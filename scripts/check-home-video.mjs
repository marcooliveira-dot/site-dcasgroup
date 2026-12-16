import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import http from 'node:http';
import {homeVideos,streamVideo} from '../server/home-video.mjs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../public/',import.meta.url));
const assets=Object.fromEntries((await readdir(root+'assets')).map(name=>['assets/'+name,true]));
const videos=await homeVideos(root,assets);
const server=http.createServer((req,res)=>streamVideo(req,res,videos.get(req.url)));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
  assert.ok(videos.size>=3);
  for(const [name,{parts,size}] of videos){
    const url='http://127.0.0.1:'+server.address().port+name;
    const head=await fetch(url,{method:'HEAD'});
    assert.equal(Number(head.headers.get('content-length')),size);
    const original=Buffer.concat(await Promise.all(parts.map(p=>readFile(p.file))));
    const edge=parts[0].length;
    for(const [range,start,end] of [['0-1',0,2],[(edge-4)+'-'+(edge+3),edge-4,edge+4],['-16',size-16,size],[(size-8)+'-',size-8,size]]){
      const r=await fetch(url,{headers:{Range:'bytes='+range}});
      assert.equal(r.status,206);
      assert.equal(r.headers.get('content-range'),'bytes '+start+'-'+(end-1)+'/'+size);
      assert.deepEqual(Buffer.from(await r.arrayBuffer()),original.subarray(start,end));
    }
    assert.equal((await fetch(url,{headers:{Range:'bytes='+size+'-'}})).status,416);
  }
  console.log('Vídeos e intervalos de bytes verificados:',videos.size);
}finally{server.close()}
