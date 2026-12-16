import fs from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const out=path.join(root,'.pages-dist');
const repo=(process.env.GITHUB_REPOSITORY||'marcooliveira-dot/site-dcasgroup').split('/')[1];
const base='/'+repo+'/';
const studio='https://dcas-group-renovado.marco-oliveira310056.chatgpt.site';
const source=await fs.readFile(path.join(root,'dist/server/index.js'),'utf8');
const module=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {defaultDaniloConfig,guidedDanilo,normalizeDanilo,normalizeDaniloQuestion,defaultHandoffConfig,publicHandoff};').toString('base64'));
const config=module.defaultDaniloConfig();
const guide=`const dcasGuideConfig=${JSON.stringify(config)};\nconst dcasDefaultHandoff=${JSON.stringify(module.publicHandoff(module.defaultHandoffConfig()))};let dcasHandoff=dcasDefaultHandoff;\nconst dcasHandoffReady=fetch('${studio}/api/danilo',{signal:AbortSignal.timeout(5000)}).then(r=>r.ok?r.json():null).then(d=>{if(d?.handoff)dcasHandoff=d.handoff}).catch(()=>{});\nconst normalizeDanilo=${module.normalizeDanilo.toString()};\n${module.normalizeDaniloQuestion.toString()}\n${module.guidedDanilo.toString()}\nasync function dcasGuideFetch(url,options={}){await dcasHandoffReady;return {ok:true,json:async()=>{if(options.method!=='POST')return {greeting:dcasGuideConfig.greeting,mode:'guide',handoff:dcasHandoff};const answer=guidedDanilo(JSON.parse(options.body).message,dcasGuideConfig);return {...answer,answer:answer.handoff&&dcasHandoff.enabled&&dcasHandoff.agents.length?dcasHandoff.message:answer.answer,mode:'guide',handoff:answer.handoff?dcasHandoff:null}}}}\n`;
function rewrite(text){return text.replace(/(["'`])\/admin(?:\.html)?(?=["'`#?])/g,'$1'+studio+'/admin').replace(/(["'`])\/(?!\/)/g,(_,quote)=>quote+base)}
await fs.rm(out,{recursive:true,force:true});await fs.mkdir(out,{recursive:true});
async function walk(dir){for(const entry of await fs.readdir(dir,{withFileTypes:true})){const from=path.join(dir,entry.name),rel=path.relative(path.join(root,'public'),from);if(entry.isDirectory()){await walk(from);continue}if(/^admin(?:[.-]|\/)/.test(rel))continue;const to=path.join(out,rel);await fs.mkdir(path.dirname(to),{recursive:true});if(rel.endsWith('.html')){const response=await module.default.fetch(new Request('https://export.invalid/'+rel),{});if(response.status===301){const target=response.headers.get('Location');await fs.writeFile(to,rewrite('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url='+base+target.slice(1)+'"><title>DCAS Group</title><a href="'+target+'">Abrir página</a></html>'))}else{if(!response.ok)throw Error('Export failed: '+rel);await fs.writeFile(to,rewrite(await response.text()))}}else if(/\.(js|css)$/.test(rel)){let text=await fs.readFile(from,'utf8');if(rel==='danilo.js')text=guide+text.replaceAll("fetch('/api/danilo'","dcasGuideFetch('/api/danilo'");await fs.writeFile(to,rewrite(text).replace(/url\(\/(?!\/)/g,'url('+base))}else await fs.copyFile(from,to)}}
await walk(path.join(root,'public'));
const redirect='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url='+studio+'/admin"><title>DCAS Studio</title><a href="'+studio+'/admin">Abrir DCAS Studio</a></html>';
await fs.writeFile(path.join(out,'admin.html'),redirect);await fs.mkdir(path.join(out,'admin'),{recursive:true});await fs.writeFile(path.join(out,'admin/index.html'),redirect);await fs.mkdir(path.join(out,'studio'),{recursive:true});await fs.writeFile(path.join(out,'studio/index.html'),redirect);await fs.writeFile(path.join(out,'.nojekyll'),'');
console.log('GitHub Pages export: '+out+' (base '+base+')');

// Static hosting serves the same MP4 URLs as the AWS range handler.
const assetDir=path.join(out,'assets');
const filenames=await fs.readdir(assetDir);
for(const name of filenames.filter(file=>file.endsWith('.part00'))){
  const prefix=name.slice(0,-2);
  const target=path.join(assetDir,prefix.slice(0,-5)+'.mp4');
  for(const part of filenames.filter(file=>file.startsWith(prefix)).sort()){
    await fs.appendFile(target,await fs.readFile(path.join(assetDir,part)));
  }
}
