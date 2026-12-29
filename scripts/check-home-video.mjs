import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import http from 'node:http';
import {homeVideos,streamVideo} from '../server/home-video.mjs';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../public/',import.meta.url));
const assets=Object.fromEntries((await readdir(root+'assets')).map(name=>['assets/'+name,true]));
const videos=await homeVideos(root,assets);
const audioFile=root+'assets/guia-do-site-dcas.m4a';
const audioSize=(await stat(audioFile)).size;
const audio={parts:[{file:audioFile,offset:0,length:audioSize}],size:audioSize,contentType:'audio/mp4'};
const server=http.createServer((req,res)=>streamVideo(req,res,req.url==='/guia.m4a'?audio:videos.get(req.url)));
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
  const audioResponse=await fetch('http://127.0.0.1:'+server.address().port+'/guia.m4a',{headers:{Range:'bytes=0-31'}});
  assert.equal(audioResponse.status,206);assert.equal(audioResponse.headers.get('content-type'),'audio/mp4');
  assert.deepEqual(Buffer.from(await audioResponse.arrayBuffer()),(await readFile(audioFile)).subarray(0,32));
  console.log('Vídeos e intervalos de bytes verificados:',videos.size);
}finally{server.close()}
