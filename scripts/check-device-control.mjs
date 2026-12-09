import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createDeviceControl, deviceRoutes, allowedHome } from '../server/device-control.mjs';
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'dcas-devices-'));let time=Date.now();
try {
  const control=createDeviceControl(directory,()=>time);
  for(const url of ['http://dcasgroup.com.br','https://dcasgroup.com.br.evil.com','https://dcasgroup.com.br@evil.com','https://dcasgroup.com.br:444','file:///etc/passwd'])assert.equal(allowedHome(url),false);
  assert.equal(allowedHome('https://novosite.dcasgroup.com.br/portal-colaborador.html'),true);
  assert.throws(()=>control.enroll({code:'wrong'}),/Código inválido/);
  const code=control.code('admin@dcasgroup.com');const linked=control.enroll({code:code.code,name:'Unidade de teste'});
  assert.throws(()=>control.enroll({code:code.code}),/Código inválido/);
  assert.equal(JSON.stringify(control.list()).includes(linked.token),false);
  assert.equal(JSON.stringify(control.list()).includes('tokenHash'),false);
  assert.throws(()=>control.poll('wrong',{}),/Vínculo inválido/);
  assert.throws(()=>control.command(linked.id,{action:'reboot'},'admin'),/dedicado/);
  assert.throws(()=>control.command(linked.id,{action:'set_url',url:'https://evil.com'},'admin'),/HTTPS/);
  control.poll(linked.token,{status:{version:'1.2.0',managed:true,kiosk:true,home:'https://novosite.dcasgroup.com.br/',battery:75}});
  const command=control.command(linked.id,{action:'reload'},'admin');
  assert.equal(control.poll(linked.token,{}).commands[0].id,command.id);
  assert.equal(control.poll(linked.token,{}).commands[0].id,command.id,'unacknowledged command is retried');
  assert.equal(control.poll(linked.token,{acks:[{id:command.id,ok:true,message:'OK'}]}).commands.length,0);
  assert.equal(control.list()[0].commands[0].status,'done');
  control.command(linked.id,{action:'restart'},'admin');time+=300001;
  assert.equal(control.poll(linked.token,{}).commands.length,0);
  assert.equal(control.list()[0].commands[1].status,'expired');
  const expired=control.code('admin');time+=600001;assert.throws(()=>control.enroll({code:expired.code}),/expirado/);
  const restored=createDeviceControl(directory,()=>time);assert.equal(restored.list()[0].id,linked.id);assert.equal(restored.list()[0].online,false);
  const handler=deviceRoutes(restored,{sendJson:(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))},allowedOrigin:()=> 'https://studio.test'});
  const server=http.createServer(async(req,res)=>{await handler(req,res,new URL(req.url,'http://localhost'),req.headers['test-admin']==='1'?'admin':null,'https://studio.test','test-ip')});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port+'/api/devices/';
  try {
    assert.equal((await fetch(base+'list')).status,403);
    assert.equal((await fetch(base+'codes',{method:'POST',headers:{'test-admin':'1','Content-Type':'application/json'},body:'{}'})).status,403);
    assert.equal((await fetch(base+'codes',{method:'POST',headers:{'test-admin':'1','Content-Type':'application/json','Origin':'https://evil.test','X-DCAS-Devices':'1'},body:'{}'})).status,403);
    const response=await fetch(base+'codes',{method:'POST',headers:{'test-admin':'1','Content-Type':'application/json','Origin':'https://studio.test','X-DCAS-Devices':'1'},body:'{}'});assert.equal(response.status,200);
    const pair=await response.json();const enrolled=await fetch(base+'enroll',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:pair.code,name:'API tablet'})});assert.equal(enrolled.status,200);const credentials=await enrolled.json();
    const poll=await fetch(base+'poll',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+credentials.token},body:'{}'});assert.equal(poll.status,200);
    assert.equal((await fetch(base+credentials.id,{method:'DELETE',headers:{'test-admin':'1','Origin':'https://studio.test','X-DCAS-Devices':'1'}})).status,200);
    assert.equal((await fetch(base+'poll',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+credentials.token},body:'{}'})).status,401);
  }finally{await new Promise(resolve=>server.close(resolve));}
  console.log('OK: pareamento único/expiração, tokens, persistência, confirmação, repetição, TTL, revogação, autorização e CSRF.');
} finally {fs.rmSync(directory,{recursive:true,force:true});}
