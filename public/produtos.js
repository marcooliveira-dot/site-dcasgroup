(()=>{
 const frame=document.querySelector('#dcas-cup-frame');
 if(!frame)return;
 window.addEventListener('message',event=>{
  if(event.source!==frame.contentWindow||event.data?.type!=='dcas:cup-height')return;
  const height=Number(event.data.height);
  if(Number.isFinite(height)&&height>=200&&height<=6000)frame.style.height=height+'px';
 });
 frame.addEventListener('load',()=>frame.contentWindow.postMessage({type:'dcas:cup-measure'},'*'));
})();
