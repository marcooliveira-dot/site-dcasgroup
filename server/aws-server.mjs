import {homeVideos, streamVideo} from './home-video.mjs';
import http from 'node:http';
import { createDeviceControl, deviceRoutes } from './device-control.mjs';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, '.local-data'));
const PUBLIC_ORIGIN = (process.env.PUBLIC_ORIGIN || '').replace(/\/+$/, '');
const SESSION_SECRET = process.env.SESSION_SECRET || '';
const DEPLOY_WEBHOOK_SECRET = process.env.DEPLOY_WEBHOOK_SECRET || '';
const COOKIE_NAME = 'dcas_session';
const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB (uploads allow up to 8 MB)
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

// CLI helper: node server/aws-server.mjs --hash-password "SuaSenhaForte"
if (process.argv[2] === '--hash-password') {
  const password = process.argv[3];
  if (!password || password.length < 8) {
    console.error('Uso: node server/aws-server.mjs --hash-password "SuaSenhaCom8OuMaisCaracteres"');
    process.exit(1);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  console.log(`scrypt$${salt}$${derived}`);
  process.exit(0);
}

function parseAdminUsers(raw) {
  const map = new Map();
  if (!raw) return map;
  for (const entry of raw.split(';')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(':');
    if (idx <= 0) continue;
    const email = trimmed.slice(0, idx).trim().toLowerCase();
    const hash = trimmed.slice(idx + 1).trim();
    if (email && hash.startsWith('scrypt$')) map.set(email, hash);
  }
  return map;
}

const ADMIN_USERS = parseAdminUsers(process.env.ADMIN_USERS || '');

function verifyPassword(password, storedHash) {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  return bufA.length > 0 && bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function signSession(email) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  if (!token || !SESSION_SECRET) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeEqualString(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.email || !data?.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    if (!ADMIN_USERS.has(data.email)) return null;
    return data.email;
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    cookies[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim());
  }
  return cookies;
}

// Simple in-memory rate limit for /login (10 attempts per 15 min per IP)
const loginAttempts = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.resetAt) return false;
  return rec.count >= 10;
}
function recordLoginFailure(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    rec.count += 1;
  }
}

// Load worker/index.js reading public/ directly from disk (no 21 MB base64 bundle in RAM).
async function loadWorkerDirect() {
  const assets = {};
  async function scanPublic(dir, relBase) {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await scanPublic(full, rel);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        assets[rel] = { type: MIME_TYPES[ext] || 'application/octet-stream' };
      }
    }
  }
  await scanPublic(PUBLIC_DIR, '');

  globalThis.__DCAS_ASSET_BYTES__ = key => {
    if (!Object.prototype.hasOwnProperty.call(assets, key)) {
      throw new Error(`Asset not found: ${key}`);
    }
    const buf = fs.readFileSync(path.join(PUBLIC_DIR, key));
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  };

  const [analyticsJs, knowledgeJson, coverageHtml, indexHtml, workerJs, clientsHtml] = await Promise.all([
    fsp.readFile(path.join(ROOT, 'worker', 'analytics.js'), 'utf8'),
    fsp.readFile(path.join(ROOT, 'worker', 'knowledge-documents.json'), 'utf8'),
    fsp.readFile(path.join(ROOT, 'worker', 'coverage.html'), 'utf8'),
    fsp.readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8'),
    fsp.readFile(path.join(ROOT, 'worker', 'index.js'), 'utf8'),
    fsp.readFile(path.join(ROOT, 'worker', 'clients.html'), 'utf8')
  ]);

  const actionPlanMatch = indexHtml.match(/(<section\b(?=[^>]*\bid="plano-em-acao")[^>]*>[\s\S]*?<\/section>)/);
  const actionPlan = actionPlanMatch ? actionPlanMatch[1] : '';

  const source = [
    analyticsJs,
    `const CLIENT_LOGOS=${JSON.stringify(clientsHtml)};`,
    `const ACTION_PLAN=${JSON.stringify(actionPlan)};`,
    `const DOCUMENT_KNOWLEDGE=${JSON.stringify(JSON.parse(knowledgeJson))};`,
    `const COVERAGE_MAP=${JSON.stringify(coverageHtml)};`,
    `const ASSETS=${JSON.stringify(assets)};`,
    'function assetBytes(key){return globalThis.__DCAS_ASSET_BYTES__(key);}',
    workerJs
  ].join('\n');

  const mod = await import('data:text/javascript;base64,' + Buffer.from(source, 'utf8').toString('base64'));
  return { worker: mod.default, assets };
}

function createFsBucket(baseDir) {
  const objectsDir = path.join(baseDir, 'objects');
  const metaDir = path.join(baseDir, 'meta');
  const locks = new Map();

  function safeRelative(key) {
    if (typeof key !== 'string' || !key || key.startsWith('/') || key.includes('\\') || key.includes('\0')) {
      throw new Error('Invalid storage key');
    }
    const normalized = path.posix.normalize(key);
    if (normalized === '..' || normalized.startsWith('../') || normalized.startsWith('/')) {
      throw new Error('Invalid storage key');
    }
    return normalized;
  }

  function withKeyLock(key, fn) {
    const prev = locks.get(key) || Promise.resolve();
    const next = prev.then(fn, fn);
    const cleanup = next.finally(() => {
      if (locks.get(key) === cleanup) locks.delete(key);
    });
    locks.set(key, cleanup);
    return next;
  }

  async function readMeta(rel) {
    try {
      const raw = await fsp.readFile(path.join(metaDir, rel + '.json'), 'utf8');
      return JSON.parse(raw);
    } catch (err) {
      if (err?.code === 'ENOENT') return null;
      throw err;
    }
  }

  return {
    async get(key) {
      const rel = safeRelative(key);
      const meta = await readMeta(rel);
      if (!meta) return null;
      try {
        const buf = await fsp.readFile(path.join(objectsDir, rel));
        return {
          body: new Uint8Array(buf),
          etag: meta.etag,
          httpMetadata: meta.httpMetadata || {},
          customMetadata: meta.customMetadata || {},
          async text() {
            return buf.toString('utf8');
          }
        };
      } catch (err) {
        if (err?.code === 'ENOENT') return null;
        throw err;
      }
    },

    async put(key, value, options = {}) {
      const rel = safeRelative(key);
      return withKeyLock(rel, async () => {
        const existing = await readMeta(rel);
        if (options.onlyIf?.etagDoesNotMatch === '*' && existing) return null;
        if (options.onlyIf?.etagMatches && existing?.etag !== options.onlyIf.etagMatches) return null;

        let buf;
        if (typeof value === 'string') {
          buf = Buffer.from(value, 'utf8');
        } else if (value instanceof ArrayBuffer) {
          buf = Buffer.from(new Uint8Array(value));
        } else if (ArrayBuffer.isView(value)) {
          buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        } else {
          buf = Buffer.from(String(value), 'utf8');
        }

        const etag = crypto.randomUUID();
        const meta = {
          etag,
          httpMetadata: options.httpMetadata || {},
          customMetadata: options.customMetadata || {}
        };

        const objPath = path.join(objectsDir, rel);
        const metaPath = path.join(metaDir, rel + '.json');
        await fsp.mkdir(path.dirname(objPath), { recursive: true });
        await fsp.mkdir(path.dirname(metaPath), { recursive: true });

        const tmpObj = `${objPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
        const tmpMeta = `${metaPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
        await fsp.writeFile(tmpObj, buf);
        await fsp.rename(tmpObj, objPath);
        await fsp.writeFile(tmpMeta, JSON.stringify(meta));
        await fsp.rename(tmpMeta, metaPath);

        return { etag };
      });
    },

    async list({ prefix = '', limit = 100, cursor } = {}) {
      const found = [];
      async function walk(dir, relBase) {
        let entries;
        try {
          entries = await fsp.readdir(dir, { withFileTypes: true });
        } catch (err) {
          if (err?.code === 'ENOENT') return;
          throw err;
        }
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            await walk(full, rel);
          } else if (entry.name.endsWith('.json')) {
            const key = rel.slice(0, -5);
            if (key.startsWith(prefix)) {
              const meta = await readMeta(key);
              if (meta) found.push({ key, customMetadata: meta.customMetadata || {} });
            }
          }
        }
      }
      await walk(metaDir, '');
      found.sort((a, b) => a.key.localeCompare(b.key));
      const start = cursor ? Number(cursor) : 0;
      const slice = found.slice(start, start + limit);
      const truncated = start + limit < found.length;
      return {
        objects: slice,
        truncated,
        cursor: truncated ? String(start + limit) : undefined
      };
    }
  };
}

const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loginPageHtml(nextPath, errorMessage = '') {
  const safeNext = /^\/(admin|studio|ops)/.test(nextPath) ? nextPath : '/admin';
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Entrar | DCAS Studio</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0b1b34;color:#0f172a;padding:24px}
  .card{width:100%;max-width:400px;background:#fff;border-radius:16px;padding:32px;box-shadow:0 20px 50px rgba(0,0,0,.35)}
  h1{margin:0 0 8px;font-size:22px;color:#0b1b34}
  p{margin:0 0 20px;font-size:14px;color:#475569}
  label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px;color:#1e293b}
  input{width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:15px}
  button{margin-top:20px;width:100%;padding:12px;border:0;border-radius:10px;background:#ea580c;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
  button:hover{background:#c2410c}
  .err{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;padding:10px 12px;border-radius:10px;font-size:13px;margin-bottom:14px}
  .back{display:block;text-align:center;margin-top:16px;font-size:13px;color:#475569;text-decoration:none}
</style>
</head>
<body>
  <form class="card" method="POST" action="/login">
    <h1>DCAS Studio</h1>
    <p>Acesso restrito aos administradores autorizados.</p>
    ${errorMessage ? `<div class="err">${escHtml(errorMessage)}</div>` : ''}
    <input type="hidden" name="next" value="${escHtml(safeNext)}">
    <label for="email">E-mail</label>
    <input id="email" name="email" type="email" required autocomplete="username">
    <label for="password">Senha</label>
    <input id="password" name="password" type="password" required autocomplete="current-password">
    <button type="submit">Entrar</button>
    <a class="back" href="/">Voltar para o site</a>
  </form>
</body>
</html>`;
}

function opsPageHtml(email) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Servidor & Deploy | DCAS Group</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#0f172a}
  header{background:#0b1b34;color:#fff;padding:16px 24px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between}
  header h1{margin:0;font-size:18px}
  .nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
  .nav a{color:#e2e8f0;text-decoration:none;font-size:13px;padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.08)}
  .nav a:hover{background:rgba(255,255,255,.18)}
  main{max-width:960px;margin:24px auto;padding:0 16px;display:grid;gap:16px}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
  .card{background:#fff;border-radius:14px;padding:20px;box-shadow:0 1px 3px rgba(15,23,42,.08);border:1px solid #e2e8f0}
  .metric-label{font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}
  .metric-val{font-size:20px;font-weight:700;margin-top:6px;color:#0b1b34}
  .metric-sub{font-size:12px;color:#475569;margin-top:4px}
  .actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}
  button,.btn{border:0;border-radius:10px;padding:11px 16px;font-size:14px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
  .btn-primary{background:#ea580c;color:#fff}.btn-primary:hover{background:#c2410c}
  .btn-secondary{background:#0b1b34;color:#fff}.btn-secondary:hover{background:#1e293b}
  .btn-light{background:#e2e8f0;color:#0f172a}.btn-light:hover{background:#cbd5e1}
  button:disabled{opacity:.55;cursor:not-allowed}
  pre{margin:12px 0 0;background:#0f172a;color:#e2e8f0;padding:14px;border-radius:10px;font-size:12px;line-height:1.5;overflow:auto;max-height:360px;white-space:pre-wrap;word-break:break-word}
  .badge{display:inline-block;font-size:12px;padding:3px 8px;border-radius:999px;background:#dcfce7;color:#166534;font-weight:600}
  .badge.warn{background:#fef3c7;color:#92400e}
</style>
</head>
<body>
<header>
  <h1>DCAS · Painel do Servidor</h1>
  <div class="nav">
    <span style="font-size:12px;color:#94a3b8">${escHtml(email)}</span>
    <a href="/admin">Painel Admin</a>
    <a href="/studio">Studio</a>
    <a href="/">Ver Site</a>
    <a href="/logout">Sair</a>
  </div>
</header>
<main>
  <div class="grid" id="metrics">
    <div class="card"><div class="metric-label">Carregando...</div></div>
  </div>

  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <h2 style="margin:0;font-size:17px">Ações rápidas</h2>
      <span id="webhook-badge" class="badge warn">Webhook GitHub: verificando...</span>
    </div>
    <p style="margin:8px 0 0;font-size:13px;color:#475569">
      Atualizar do GitHub executa <code>git pull</code> e reinicia o serviço automaticamente. Os dados editados no Studio (<code>/var/lib/dcas-data</code>) são preservados.
    </p>
    <div class="actions">
      <button id="btn-deploy" class="btn-primary" onclick="runDeploy()">Atualizar do GitHub (Deploy)</button>
      <button id="btn-restart" class="btn-secondary" onclick="runRestart()">Reiniciar Servidor</button>
      <a class="btn btn-light" href="/api/ops/backup">Baixar Backup dos Dados (.tar.gz)</a>
      <button class="btn-light" onclick="loadAll()">Atualizar Status</button>
    </div>
    <pre id="output" hidden></pre>
  </div>

  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
      <h2 style="margin:0;font-size:17px">Logs recentes do serviço</h2>
      <button class="btn-light" onclick="loadLogs()">Recarregar logs</button>
    </div>
    <pre id="logs">Carregando logs...</pre>
  </div>
</main>
<script>
const out = document.getElementById('output');
function showOut(text){ out.hidden = false; out.textContent = text; }

async function loadStatus(){
  const r = await fetch('/api/ops/status');
  if (r.status === 401 || r.status === 403) { location.href = '/login?next=/ops'; return false; }
  if (!r.ok) return false;
  const d = await r.json();
  document.getElementById('metrics').innerHTML = [
    ['Versão (Git)', d.gitCommit || '—', d.gitBranch ? ('Branch: ' + d.gitBranch + (d.gitMessage ? ' · ' + d.gitMessage : '')) : ''],
    ['Memória RAM', d.memUsedMb + ' / ' + d.memTotalMb + ' MB', 'Processo Node: ' + d.nodeRssMb + ' MB'],
    ['Disco', d.diskUsage || '—', 'Dados do Studio: ' + (d.dataSize || '—')],
    ['Uptime', d.uptime, 'IA OpenAI: ' + (d.openaiConfigured ? 'Ativa' : 'Modo guia')]
  ].map(([l,v,s]) => '<div class="card"><div class="metric-label">'+l+'</div><div class="metric-val">'+v+'</div><div class="metric-sub">'+s+'</div></div>').join('');
  const wb = document.getElementById('webhook-badge');
  wb.textContent = d.webhookConfigured ? 'Deploy automático GitHub: Ativo' : 'Deploy automático GitHub: Não configurado';
  wb.className = 'badge' + (d.webhookConfigured ? '' : ' warn');
  return true;
}

async function loadLogs(){
  const el = document.getElementById('logs');
  el.textContent = 'Carregando logs...';
  try {
    const r = await fetch('/api/ops/logs');
    if (!r.ok) return;
    const d = await r.json();
    el.textContent = d.logs || d.error || 'Sem logs.';
  } catch {}
}

async function waitForReconnect(baseMsg){
  for (let i = 1; i <= 15; i++) {
    await new Promise(r => setTimeout(r, 1200));
    try {
      const ok = await loadStatus();
      if (ok) {
        await loadLogs();
        showOut(baseMsg + '\\n\\nServidor online novamente!');
        return;
      }
    } catch {}
  }
  showOut(baseMsg + '\\n\\nO servidor demorou para responder. Clique em "Atualizar Status".');
}

async function runDeploy(){
  if (!confirm('Deseja puxar as atualizações do GitHub e reiniciar o servidor agora?')) return;
  const btn = document.getElementById('btn-deploy');
  btn.disabled = true;
  showOut('Executando git pull... aguarde.');
  try {
    const r = await fetch('/api/ops/deploy', { method: 'POST', headers: { 'X-DCAS-Ops': '1' } });
    const d = await r.json();
    const msg = (d.ok ? 'SUCESSO! Reiniciando servidor e reconectando...\\n\\n' : 'ERRO:\\n\\n') + (d.output || d.error || '');
    showOut(msg);
    if (d.ok) await waitForReconnect(msg);
  } catch (e) {
    showOut('Erro de comunicação: ' + e.message);
  } finally {
    btn.disabled = false;
  }
}

async function runRestart(){
  if (!confirm('Reiniciar o serviço dcas-site agora?')) return;
  const msg = 'Reiniciando servidor... reconectando automaticamente.';
  showOut(msg);
  try {
    await fetch('/api/ops/restart', { method: 'POST', headers: { 'X-DCAS-Ops': '1' } });
  } catch {}
  await waitForReconnect(msg);
}

function loadAll(){ loadStatus(); loadLogs(); }
loadAll();
</script>
</body>
</html>`;
}

async function runCmd(cmd, args, opts = {}) {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      cwd: ROOT,
      timeout: 120000,
      maxBuffer: 2 * 1024 * 1024,
      ...opts
    });
    return { ok: true, output: `${stdout || ''}${stderr || ''}`.trim() };
  } catch (err) {
    const out = `${err.stdout || ''}\n${err.stderr || ''}\n${err.message || ''}`.trim();
    return { ok: false, output: out };
  }
}

let deployInProgress = false;
async function executeDeploy() {
  if (deployInProgress) {
    return { ok: false, status: 409, output: 'Já existe uma atualização em andamento. Aguarde concluir.' };
  }
  deployInProgress = true;
  const log = [];
  try {
    const steps = [
      ['git', ['fetch', 'origin', 'main']],
      ['git', ['pull', '--ff-only', 'origin', 'main']]
    ];
    for (const [cmd, args] of steps) {
      log.push(`$ ${cmd} ${args.join(' ')}`);
      const res = await runCmd(cmd, args);
      if (res.output) log.push(res.output);
      if (!res.ok) {
        return { ok: false, status: 500, output: log.join('\n') };
      }
    }
    log.push('\nAtualização concluída. Reiniciando serviço via systemd...');
    setTimeout(() => process.exit(0), 600);
    return { ok: true, status: 200, output: log.join('\n') };
  } finally {
    deployInProgress = false;
  }
}

function formatUptime(sec) {
  const s = Math.floor(sec);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

async function getOpsStatus(env) {
  const [branch, commit, disk, dataDu] = await Promise.all([
    runCmd('git', ['rev-parse', '--abbrev-ref', 'HEAD']),
    runCmd('git', ['log', '-1', '--format=%h|%s']),
    runCmd('df', ['-h', '/']),
    runCmd('du', ['-sh', DATA_DIR])
  ]);
  const [hash, msg] = commit.ok ? commit.output.split('|') : ['', ''];
  let diskUsage = '—';
  if (disk.ok) {
    const lines = disk.output.split('\n');
    const cols = (lines[1] || '').trim().split(/\s+/);
    if (cols.length >= 5) diskUsage = `${cols[2]} / ${cols[1]} (${cols[4]})`;
  }
  const dataSize = dataDu.ok ? dataDu.output.split(/\s+/)[0] : '0B';
  const totalMb = Math.round(os.totalmem() / 1024 / 1024);
  const freeMb = Math.round(os.freemem() / 1024 / 1024);
  return {
    gitBranch: branch.ok ? branch.output : '',
    gitCommit: hash || '',
    gitMessage: (msg || '').slice(0, 60),
    memTotalMb: totalMb,
    memUsedMb: totalMb - freeMb,
    nodeRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    diskUsage,
    dataSize,
    uptime: formatUptime(process.uptime()),
    openaiConfigured: Boolean(env.OPENAI_API_KEY),
    webhookConfigured: Boolean(DEPLOY_WEBHOOK_SECRET)
  };
}

function readNodeBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        req.destroy();
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function resolveOrigin(req) {
  if (PUBLIC_ORIGIN) return PUBLIC_ORIGIN;
  const proto = (req.headers['x-forwarded-proto'] || 'http').toString().split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || `${HOST}:${PORT}`).toString().split(',')[0].trim();
  return `${proto}://${host}`;
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function start() {
  const { worker, assets } = await loadWorkerDirect();
  const videos = await homeVideos(PUBLIC_DIR, assets);
  const bucket = createFsBucket(DATA_DIR);
  const env = {
    BUCKET: bucket,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
    OPENAI_MODEL: process.env.OPENAI_MODEL || ''
  };

  if (!SESSION_SECRET || ADMIN_USERS.size === 0) {
    console.warn('[AVISO] SESSION_SECRET ou ADMIN_USERS não configurados: o painel /admin ficará bloqueado até configurá-los.');
  }

  const handleDevices = deviceRoutes(createDeviceControl(path.join(DATA_DIR, 'device-control')), { sendJson, allowedOrigin: origin => origin });
  const server = http.createServer(async (req, res) => {
    try {
      const origin = resolveOrigin(req);
      const url = new URL(req.url || '/', origin);
      const isHttps = origin.startsWith('https://');
      const clientIp = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();

      // Fast-path: stream static non-HTML assets directly from public/ without buffering in worker
      if ((req.method === 'GET' || req.method === 'HEAD') && url.pathname.startsWith('/assets/')) {
        if (videos.has(url.pathname)) return await streamVideo(req, res, videos.get(url.pathname));
        const assetKey = decodeURIComponent(url.pathname.slice(1));
        if (Object.prototype.hasOwnProperty.call(assets, assetKey)) {
          const fullPath = path.join(PUBLIC_DIR, assetKey);
          const stat = await fsp.stat(fullPath);
          if (/\.(?:m4a|wav)$/i.test(assetKey)) {
            return await streamVideo(req, res, {parts:[{file:fullPath,offset:0,length:stat.size}],size:stat.size,contentType:assets[assetKey].type});
          }
          res.writeHead(200, {
            'Content-Type': assets[assetKey].type,
            'Content-Length': stat.size,
            'Cache-Control': 'public, max-age=3600',
            'X-Content-Type-Options': 'nosniff'
          });
          if (req.method === 'HEAD') {
            res.end();
          } else {
            fs.createReadStream(fullPath).pipe(res);
          }
          return;
        }
      }

      // GitHub Actions webhook endpoint (authenticated via DEPLOY_WEBHOOK_SECRET)
      if (url.pathname === '/api/ops/webhook-deploy') {
        if (req.method !== 'POST') return sendJson(res, 405, { error: 'Método inválido.' });
        if (!DEPLOY_WEBHOOK_SECRET) return sendJson(res, 503, { error: 'Webhook não configurado no servidor.' });
        const auth = (req.headers.authorization || '').toString();
        const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
        if (!safeEqualString(token, DEPLOY_WEBHOOK_SECRET)) {
          return sendJson(res, 403, { error: 'Token inválido.' });
        }
        const result = await executeDeploy();
        return sendJson(res, result.status, { ok: result.ok, output: result.output });
      }

      if (url.pathname === '/login') {
        if (req.method === 'GET') {
          const nextPath = url.searchParams.get('next') || '/admin';
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(loginPageHtml(nextPath));
          return;
        }
        if (req.method === 'POST') {
          if (isRateLimited(clientIp)) {
            res.writeHead(429, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(loginPageHtml('/admin', 'Muitas tentativas. Aguarde 15 minutos e tente novamente.'));
            return;
          }
          const raw = (await readNodeBody(req)).toString('utf8');
          const form = new URLSearchParams(raw);
          const email = (form.get('email') || '').trim().toLowerCase();
          const password = form.get('password') || '';
          const nextPath = form.get('next') || '/admin';
          const stored = ADMIN_USERS.get(email);
          if (!SESSION_SECRET || !stored || !verifyPassword(password, stored)) {
            recordLoginFailure(clientIp);
            res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(loginPageHtml(nextPath, 'E-mail ou senha inválidos.'));
            return;
          }
          const token = signSession(email);
          const cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}${isHttps ? '; Secure' : ''}`;
          const target = /^\/(admin|studio|ops)/.test(nextPath) ? nextPath : '/admin';
          res.writeHead(302, { 'Set-Cookie': cookie, Location: target, 'Cache-Control': 'no-store' });
          res.end();
          return;
        }
      }

      if (url.pathname === '/logout') {
        const cookie = `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isHttps ? '; Secure' : ''}`;
        res.writeHead(302, { 'Set-Cookie': cookie, Location: '/login', 'Cache-Control': 'no-store' });
        res.end();
        return;
      }

      const cookies = parseCookies(req.headers.cookie);
      const authedEmail = verifySession(cookies[COOKIE_NAME]);
      if (await handleDevices(req, res, url, authedEmail, origin, clientIp)) return;
      if (url.pathname === "/admin/devices" || url.pathname === "/admin-devices.html") {
        if (!authedEmail) { res.writeHead(302, { Location: "/login?next=/admin/devices", "Cache-Control": "no-store" }); res.end(); return; }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        res.end(await fsp.readFile(path.join(PUBLIC_DIR, "admin-devices.html"))); return;
      }

      // Server management UI (/ops) and API (/api/ops/*)
      if (url.pathname === '/ops') {
        if (!authedEmail) {
          res.writeHead(302, { Location: '/login?next=/ops', 'Cache-Control': 'no-store' });
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(opsPageHtml(authedEmail));
        return;
      }

      if (url.pathname.startsWith('/api/ops/')) {
        if (!authedEmail) return sendJson(res, 403, { error: 'Acesso restrito aos administradores.' });
        const action = url.pathname.slice('/api/ops/'.length);
        if (req.method !== 'GET' && (req.headers.origin !== origin || req.headers['x-dcas-ops'] !== '1')) {
          return sendJson(res, 403, { error: 'Origem não autorizada.' });
        }
        if (action === 'status' && req.method === 'GET') {
          return sendJson(res, 200, await getOpsStatus(env));
        }
        if (action === 'logs' && req.method === 'GET') {
          const r = await runCmd('journalctl', ['-u', 'dcas-site', '-n', '80', '--no-pager']);
          return sendJson(res, 200, { logs: r.output });
        }
        if (action === 'deploy' && req.method === 'POST') {
          const result = await executeDeploy();
          return sendJson(res, result.status, { ok: result.ok, output: result.output });
        }
        if (action === 'restart' && req.method === 'POST') {
          sendJson(res, 200, { ok: true, message: 'Reiniciando servidor...' });
          setTimeout(() => process.exit(0), 400);
          return;
        }
        if (action === 'backup' && req.method === 'GET') {
          await fsp.mkdir(DATA_DIR, { recursive: true });
          const stamp = new Date().toISOString().slice(0, 10);
          res.writeHead(200, {
            'Content-Type': 'application/gzip',
            'Content-Disposition': `attachment; filename="dcas-backup-${stamp}.tar.gz"`,
            'Cache-Control': 'no-store'
          });
          const tar = spawn('tar', ['-czf', '-', '-C', DATA_DIR, '.']);
          tar.stdout.pipe(res);
          tar.on('error', () => { if (!res.headersSent) sendJson(res, 500, { error: 'Erro ao gerar backup.' }); });
          return;
        }
        return sendJson(res, 405, { error: 'Operação inválida.' });
      }

      const isAdminPage = ['/admin', '/admin.html', '/admin-home.html', '/studio'].includes(url.pathname);
      if (isAdminPage && !authedEmail) {
        res.writeHead(302, { Location: `/login?next=${encodeURIComponent(url.pathname)}`, 'Cache-Control': 'no-store' });
        res.end();
        return;
      }

      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (v === undefined) continue;
        // Never trust client-supplied platform identity headers
        if (k.toLowerCase() === 'oai-authenticated-user-email') continue;
        if (Array.isArray(v)) headers.set(k, v.join(', '));
        else headers.set(k, v);
      }
      if (authedEmail) {
        headers.set('oai-authenticated-user-email', authedEmail);
      }

      const hasBody = !['GET', 'HEAD'].includes(req.method || 'GET');
      const body = hasBody ? await readNodeBody(req) : undefined;
      const request = new Request(url.toString(), {
        method: req.method,
        headers,
        body
      });

      const response = await worker.fetch(request, env);
      const outHeaders = {};
      response.headers.forEach((value, key) => {
        outHeaders[key] = value;
      });
      const responseBuf = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, outHeaders);
      res.end(responseBuf);
    } catch (err) {
      const code = err?.statusCode === 413 ? 413 : 500;
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: code === 413 ? 'Arquivo muito grande.' : 'Erro interno do servidor.' }));
    }
  });

  server.listen(PORT, HOST, () => {
    const rssMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
    console.log(`DCAS server rodando em http://${HOST}:${PORT} (dados em ${DATA_DIR}, RAM: ${rssMb} MB)`);
  });
}

start();
