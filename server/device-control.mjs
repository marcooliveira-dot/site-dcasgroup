import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const actions = new Set(['reload', 'restart', 'set_url', 'lock', 'unlock', 'reboot', 'open_code', 'open_ponto', 'home']);
const APP_NAMES = {'br.com.dcasfacilities.dcascode':'Dcas Code', 'br.com.dcasfacilities.ponto':'Ponto DCAS'};
function appInventory(value) {
  if (!Array.isArray(value)) return [];
  return Object.entries(APP_NAMES).map(([pkg,name]) => {
    const app=value.find(a=>a && a.package===pkg) || {};
    return {package:pkg,name,installed:app.installed===true,trusted:app.trusted===true,enabled:app.enabled===true,version:String(app.version || '').slice(0,100)};
  });
}
export function allowedHome(value) {
  try { if(typeof value !== 'string') return false; const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password && (!u.port || u.port === '443') && ['dcasgroup.com.br','dcasgroup.com','dcasfacilities.com.br'].some(h => u.hostname === h || u.hostname.endsWith('.'+h)); } catch { return false; }
}
export function createDeviceControl(directory, now = Date.now) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = path.join(directory, 'devices.json');
  let db = { devices: [], codes: [] };
  if (fs.existsSync(file)) db = JSON.parse(fs.readFileSync(file, 'utf8'));
  function save() { const tmp = file+'.tmp'; fs.writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 }); fs.renameSync(tmp, file); }
  function prune() { db.codes = db.codes.filter(c => c.expires > now()); for (const d of db.devices) { for (const c of d.commands) if (['pending','delivered'].includes(c.status) && c.expires < now()) c.status = 'expired'; d.commands = d.commands.slice(-100); } }
  function device(id) { const d = db.devices.find(d => d.id === id); if (!d) fail(404, 'Dispositivo não encontrado.'); return d; }
  function publicDevice(d) { const { tokenHash, ...safe } = d; return { ...safe, online: now()-d.lastSeen < 90000 }; }
  return {
    list() { prune(); return db.devices.map(publicDevice); },
    code(actor) { prune(); const code = crypto.randomBytes(6).toString('hex').toUpperCase(); const expires = now()+600000; db.codes.push({ hash: hash(code), expires, actor }); db.codes = db.codes.slice(-50); save(); return { code, expires }; },
    enroll(input) {
      prune(); const code = String(input.code || '').toUpperCase().replace(/[\s-]/g,'');
      const index = db.codes.findIndex(c => c.hash === hash(code)); if (index < 0) fail(403, 'Código inválido, utilizado ou expirado.');
      if (db.devices.length >= 1000) fail(409, 'Limite de dispositivos atingido.');
      const token = crypto.randomBytes(32).toString('hex'); const d = { id: crypto.randomUUID(), name: String(input.name || 'Tablet DCAS').slice(0,80), tokenHash: hash(token), enrolledBy: db.codes[index].actor, enrolledAt: now(), lastSeen: now(), status: {}, commands: [] };
      db.codes.splice(index,1); db.devices.push(d); save(); return { id:d.id, token };
    },
    poll(token, input) {
      const tokenHash = hash(String(token || '')); const d = db.devices.find(d => d.tokenHash === tokenHash); if (!d) fail(401, 'Vínculo inválido ou revogado.');
      prune(); d.lastSeen = now(); const s = input.status || {};
      d.status = { version:String(s.version || '').slice(0,30), model:String(s.model || '').slice(0,80), managed:s.managed === true, kiosk:s.kiosk === true, home:allowedHome(s.home) ? s.home.slice(0,2000) : '', battery:Number.isFinite(s.battery) ? Math.max(-1,Math.min(100,s.battery)) : -1, agent:s.agent===true, apps:appInventory(s.apps) };
      for (const ack of (Array.isArray(input.acks) ? input.acks.slice(0,100) : [])) { if (!ack || typeof ack !== "object") continue; const c = d.commands.find(c => c.id === ack.id); if (c && ['pending','delivered'].includes(c.status)) { c.status = ack.ok === true ? 'done' : 'failed'; c.result = String(ack.message || '').slice(0,300); c.finishedAt = now(); } }
      const commands = d.commands.filter(c => ['pending','delivered'].includes(c.status)); for (const c of commands) c.status='delivered'; save(); return { commands };
    },
    command(id, input, actor) {
      prune(); const d = device(id); if (!actions.has(input.action)) fail(400, 'Comando inválido.');
      if (['lock','unlock','reboot','open_code','open_ponto','home'].includes(input.action) && !d.status.managed) fail(409, 'Este comando exige Android configurado como dispositivo dedicado.');
      if (['open_code','open_ponto','home'].includes(input.action) && !d.status.agent) fail(409, 'Atualize o DCAS Quiosque para a versão 1.3 ou superior.');
      if (['open_code','open_ponto'].includes(input.action)) {
        const pkg = input.action === 'open_code' ? 'br.com.dcasfacilities.dcascode' : 'br.com.dcasfacilities.ponto';
        const app = (d.status.apps || []).find(a=>a.package===pkg);
        if(!app?.installed || !app.trusted || !app.enabled) fail(409,'O aplicativo precisa estar instalado, ativo e com a assinatura autorizada.');
      }
      if (input.action === 'set_url' && (!allowedHome(input.url) || input.url.length > 2000)) fail(400, 'Informe uma URL HTTPS dos domínios corporativos DCAS.');
      if (d.commands.filter(c => ['pending','delivered'].includes(c.status)).length >= 20) fail(409, 'Há muitos comandos aguardando.');
      const command = { id:crypto.randomUUID(), action:input.action, url:input.action === 'set_url' ? input.url : undefined, actor, createdAt:now(), expires:now()+300000, status:'pending' };
      d.commands.push(command); save(); return command;
    },
    revoke(id) { device(id); db.devices = db.devices.filter(d => d.id !== id); save(); return { ok:true }; }
  };
}

export function deviceRoutes(control, { sendJson, allowedOrigin }) {
  const attempts = new Map();
  return async function(req, res, url, email, origin, ip) {
    if (!url.pathname.startsWith('/api/devices/')) return false;
    const endpoint = url.pathname.slice('/api/devices/'.length);
    try {
      let input = {};
      const isAgent = endpoint === 'enroll' || endpoint === 'poll';
      if (!isAgent) {
        if (!email) fail(403, 'Acesso restrito aos administradores.');
        if (req.method !== 'GET' && (req.headers.origin !== allowedOrigin(origin) || req.headers['x-dcas-devices'] !== '1')) fail(403, 'Origem não autorizada.');
      }
      if (req.method === 'POST') {
        if (!String(req.headers['content-type'] || '').startsWith('application/json')) fail(415, 'Envie JSON.');
        const chunks=[]; let size=0;
        for await (const chunk of req) { size+=chunk.length; if(size>65536) fail(413,'Pedido muito grande.'); chunks.push(chunk); }
        try { input=JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { fail(400,'JSON inválido.'); }
        if (!input || typeof input !== 'object' || Array.isArray(input)) fail(400,'Pedido inválido.');
      }
      let result;
      if (endpoint === 'enroll' && req.method === 'POST') {
        const time = Date.now(); for (const [key,v] of attempts) if(v.until<time) attempts.delete(key);
        if (!attempts.has(ip) && attempts.size>=10000) fail(429,'Tente mais tarde.');
        const a = attempts.get(ip) || { count:0, until:time+900000 }; attempts.set(ip,a); if(++a.count>10) fail(429,'Aguarde 15 minutos para tentar novamente.');
        result = control.enroll(input);
      } else if (endpoint === 'poll' && req.method === 'POST') result=control.poll(String(req.headers.authorization || '').replace(/^Bearer /,''),input);
      else if(endpoint === 'list' && req.method === 'GET') result={ devices:control.list() };
      else if(endpoint === 'codes' && req.method === 'POST') result=control.code(email);
      else if(/^[-a-f0-9]+\/commands$/.test(endpoint) && req.method === 'POST') result={ command:control.command(endpoint.split('/')[0],input,email) };
      else if(/^[-a-f0-9]+$/.test(endpoint) && req.method === 'DELETE') result=control.revoke(endpoint);
      else fail(405,'Operação inválida.');
      sendJson(res,200,result);
    } catch(error) { if(!error.status) console.error('[devices]',error); sendJson(res,error.status || 500,{error:error.status ? error.message : 'Não foi possível concluir a operação.'}); }
    return true;
  };
}
