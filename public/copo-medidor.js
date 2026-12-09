
const byId=id=>document.getElementById(id),product=byId('product'),use=byId('use'),amount=byId('amount'),format=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:3});
const products={
 h:{name:'Audax · Hipoclorito de sódio 5%',r:20,desc:'Higienização de sanitários, aplicação em ralos, desinfecção de lixeiras e limpeza da sala de lixo.'},
 v:{name:'Audax · Limpa vidros',r:0,desc:'Limpeza de vidros e espelhos.'},
 d:{name:'Audax · Desinfetante bactericida',r:5,desc:'Manutenção da higienização de sanitários e vestiários.'},
 m:{name:'Audax · Multiuso',r:320,desc:'Manutenção da limpeza de pisos em áreas de clientes, salão e cozinha.'},
 c:{name:'Audax · Detergente neutro',r:0,desc:'Lavagens e limpezas de áreas em geral.'},
 a:{name:'Audax · Álcool 70°',r:0,desc:'Limpeza de mesas e manutenção da limpeza de vidros e espelhos.'}
};
for(const [k,item] of Object.entries(products)){item.rgb=[158,192,185];product.add(new Option(item.name,k))}
const canvas=byId('glass'),ctx=canvas.getContext('2d');
const slices=120,tau=2*Math.PI;
let angle=.22,tilt=.18,level=0,target=0,frame=0,capacity=500;
function project(r,y,a){
 const z=r*Math.cos(a),x=r*Math.sin(a),p=1/(1-z*.07);
 return [327+143*x*p,267-143*(y*Math.cos(tilt)-z*Math.sin(tilt))*p];
}
function polygon(points,color){
 ctx.beginPath();ctx.moveTo(...points[0]);for(const point of points.slice(1))ctx.lineTo(...point);
 ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function ring(r,y,color,width){
 ctx.beginPath();for(let i=0;i<=slices;i++){const point=project(r,y,i*tau/slices);if(i)ctx.lineTo(...point);else ctx.moveTo(...point)}
 ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function disk(r,y,color){polygon(Array.from({length:slices},(_,i)=>project(r,y,i*tau/slices)),color)}
function wall(r0,y0,r1,y1,front,liquid){
 for(let i=0;i<slices;i++){
  const a=i*tau/slices,b=(i+1.09)*tau/slices,m=(a+b)/2;
  if((Math.cos(m)>0)!==front)continue;
  const normal=Math.sin(m),edge=Math.abs(normal)**5,shine=Math.exp(-((normal+.56)**2)/.011)+.63*Math.exp(-((normal-.65)**2)/.022);
  let color;
  if(liquid){const rgb=products[product.value].rgb;const gain=.88+.14*(1-normal)/2-.19*edge;
   color='rgb('+rgb.map(v=>Math.round(v*gain+(255-v)*.23*shine)).join(',')+')';
  }else{color=shine>.1?'rgba(255,255,255,'+(.1+.45*shine)+')':'rgba(83,120,108,'+(.015+.19*edge)+')'}
  polygon([project(r0,y0,a),project(r0,y0,b),project(r1,y1,b),project(r1,y1,a)],color);
 }
}
function paint(){
 ctx.clearRect(0,0,680,540);
 ctx.save();ctx.translate(338,478);ctx.scale(1,.145);
 const shadow=ctx.createRadialGradient(0,0,10,0,0,162);shadow.addColorStop(0,'#39372354');shadow.addColorStop(1,'#39372300');ctx.fillStyle=shadow;ctx.fillRect(-170,-170,340,340);ctx.restore();
 disk(.936,-1.19,'rgba(126,165,148,.20)');wall(.935,-1.18,1,1.25,false,false);
 ring(.935,-1.18,'rgba(82,120,104,.34)',3);ring(.92,-1.08,'rgba(255,255,255,.8)',3);
 if(level>.00001){
  const y=-1.05+2.19*level,r=.9+.065*level,rgb=products[product.value].rgb;
  wall(.9,-1.05,r,y,true,true);disk(r,y,'rgb('+rgb.map(v=>Math.round(v+(255-v)*.34)).join(',')+')');
  ring(r,y,'rgba(255,255,255,.49)',2);
 }
 wall(.935,-1.18,1,1.25,true,false);
 ring(1,1.25,'rgba(88,119,103,.43)',3);ring(.98,1.246,'rgba(255,255,255,.96)',3);
 for(let i=1;i<=10;i++){
  const a=angle+.58;if(Math.cos(a)<.2)continue;
  const y=-1.05+2.19*i/10,r=.94+.058*i/10;
  const p=project(r,y,a),q=project(r,y,a+(i%2===0?.19:.09));
  ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.strokeStyle='rgba(44,60,48,.58)';ctx.lineWidth=2;ctx.stroke();if(i%2===0){ctx.font="19px sans-serif";ctx.fillStyle="#314940";ctx.textAlign="right";ctx.fillText(i*50,p[0]-5,p[1]+5)}
 }
}
function drawCup(volume){
 target=(volume%500 || (volume>0?500:0))/500;
 cancelAnimationFrame(frame);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){level=target;paint();return}
 function animate(){level+=(target-level)*.16;if(Math.abs(target-level)<.001)level=target;paint();if(level!==target)frame=requestAnimationFrame(animate)}
 animate();
}
let drag=null;
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;angle+=(e.clientX-drag[0])*.019;tilt=Math.max(.06,Math.min(.41,tilt+(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY];paint()};
canvas.onlostpointercapture=()=>{drag=null};
const bucketBase=[[62,215],[263,191],[331,225],[132,250]],bucketRim=[[42,61],[276,34],[353,72],[119,104]];
let batch=null,recipe=null,bucketFrame=0;
const volumeText=n=>n>=1000?format(n/1000)+' L':format(n)+' mL';
function bucketSection(h){return bucketBase.map((pt,i)=>pt.map((n,j)=>n+(bucketRim[i][j]-n)*h))}
function bucketHeight(f){
 // Integrate the cross-sectional area of the tapered container.
 const a=201,b=33,c=69,d=8, integral=h=>a*c*h+(a*d+b*c)*h*h/2+b*d*h*h*h/3;
 let lo=0,hi=1;for(let i=0;i<22;i++){const mid=(lo+hi)/2;if(integral(mid)<f*integral(1))lo=mid;else hi=mid}
 return (lo+hi)/2;
}
function paintBucket(p,w,cap){
 const sum=p+w,h=bucketHeight(Math.min(1,sum/cap)),top=bucketSection(h),bottom=bucketBase;
 const pigment=products[product.value].rgb,tint=p/Math.max(sum,.000001);
 const rgb=pigment.map((v,i)=>Math.round(v*tint+[127,199,219][i]*(1-tint)));
 function face(points,shade,opacity){return '<polygon points="'+points.map(q=>q.join(',')).join(' ')+'" fill="rgb('+rgb.map(v=>Math.min(255,Math.round(v*shade))).join(',')+')" opacity="'+opacity+'"/>'}
 byId('fluid').innerHTML=sum>0?face([bottom[0],bottom[3],top[3],top[0]],.84,.9)+face([bottom[3],bottom[2],top[2],top[3]],.96,.91)+face(top,1.1,.93):'';
 byId('ticks').innerHTML=[.25,.5,.75,1].map(f=>{const q=bucketSection(bucketHeight(f))[2];return '<path d="M'+(q[0]-18)+' '+(q[1]+1)+'l13 -2" stroke="#426777" stroke-width="2"/>'}).join('');
}

let fillFrame=0;
function update(){
 const k=product.value,item=products[k],multi=k==='m',heavy=use.value==='heavy';
 const ready=item.r===0;
 for(const id of ['prep','visuals','eq','note','rule'])byId(id).hidden=ready;
 for(const id of ['readyName','readyDetails'])byId(id).hidden=!ready;
 for(const b of document.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',b.dataset.key===k);
 if(ready){
  cancelAnimationFrame(frame);cancelAnimationFrame(fillFrame);
  byId('readyName').textContent=item.name;byId('purpose').textContent=item.desc;
  byId('desc').textContent=({v:'Limpa-vidros Audax de aplicação manual.',c:'Detergente neutro Audax de aplicação manual.',a:'Álcool 70° Audax de aplicação manual.'})[k]+' O plano orienta usar o produto diretamente, sem adicionar água.';
  return;
 }
 const rule=item.r?'Referência do plano · '+(multi?'50 mL de produto + 16.000 mL de água':'100 mL de produto + '+format(item.r*100)+' mL de água'):'Pronto para uso · 0 mL de água';
 byId('rule').textContent=rule;byId('desc').textContent=item.desc;
 byId('note').textContent=heavy?'O plano não especifica dose maior para limpeza forte. A dosagem exibida é a normal.':'Capacidade do balde: 4.000 mL, contando produto e água.';
 if(k==='d')byId('note').textContent+=' O boletim Butterfly exige produto puro por 10 minutos para efeito bactericida. A proporção do plano se refere à manutenção.';
 byId('volumeBox').hidden=false;
 const raw=amount.value.trim(),requested=Number(raw.replace(',','.'));
 const unit=1+item.r;
 const valid=/^\d+(?:[.,]\d+)?$/.test(raw)&&requested>=unit&&requested<=4000;
 const dose=valid?Math.floor(requested/unit):0,water=dose*item.r,total=dose+water;
 byId('error').textContent=valid?(total<requested?'Com medidas inteiras, este preparo rende '+format(total)+' mL.':''):'Escolha um volume entre '+format(unit)+' e 4.000 mL.';
 const presets=k==='m'?[321,1605,3210,3852]:k==='d'?[600,1200,2400,3600]:k==='h'?[525,1050,2100,3150]:[500,1000,2000,4000];
 document.querySelectorAll('[data-volume]').forEach((button,i)=>{button.dataset.volume=presets[i];button.textContent=format(presets[i])+' mL'});
 drawCup(dose);const full=Math.floor(dose/500),rest=dose%500;
 byId('scale').textContent=!valid?'—':dose<=500?format(dose)+' mL':full+' × 500 mL'+(rest?' + '+format(rest)+' mL':'');
 if(valid && dose%50!==0)byId('scale').textContent+=' · Use um medidor graduado em 1 mL para medir entre as marcas do copo.';
 byId('adjust').value=valid?Math.round(requested):1;
 for(const b of document.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',b.dataset.key===k);
 cancelAnimationFrame(fillFrame);
 const cap=4000;
 if(!valid||matchMedia('(prefers-reduced-motion: reduce)').matches)paintBucket(dose,water,cap);
 else{let start;function fill(now){start??=now;const t=(now-start)/500;paintBucket(dose*Math.min(1,t),water*Math.max(0,Math.min(1,t-1)),cap);if(t<(water?2:1))fillFrame=requestAnimationFrame(fill)}fillFrame=requestAnimationFrame(fill)}
 byId('bucketScale').textContent=valid?format(total)+' / 4.000 mL':'—';
 byId('eq').textContent=!valid?'Preparo bloqueado':(water?'Meça '+format(dose)+' mL de produto e '+format(water)+' mL de água. Rendimento: '+format(total)+' mL.':'Meça '+format(dose)+' mL de produto puro. Use sem adicionar água.');
}
function choose(){use.replaceChildren(new Option('Manutenção conforme o plano','normal'));const heavy=new Option('Limpeza pesada: confirmar com a supervisão','heavy');heavy.disabled=true;use.add(heavy);update()}
byId('adjust').oninput=e=>{amount.value=e.target.value;update()};
 document.querySelectorAll('[data-volume]').forEach(b=>b.onclick=()=>{amount.value=b.dataset.volume;update()});
 document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{product.value=b.dataset.key;choose()});
 product.onchange=choose;use.onchange=amount.oninput=update;choose();

// The host only receives the rendered height; no employee data is exchanged.
function reportHeight(){parent.postMessage({type:'dcas:cup-height',height:Math.ceil(document.querySelector('main').getBoundingClientRect().height)+24},'*')}
new ResizeObserver(reportHeight).observe(document.querySelector('main'));
window.addEventListener('message',event=>{if(event.source===parent&&event.data?.type==='dcas:cup-measure')reportHeight()});
window.addEventListener('load',reportHeight);
