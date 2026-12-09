/* Image appearance controls shared by Home and the other Studio pages. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const dimensions=['image-width','image-width-unit','image-height','image-height-unit'];
const controls=[...dimensions,'image-ratio','image-fit','image-shape','image-rounding','image-position'];
const ratios=new Set(['1 / 1','4 / 3','16 / 9','3 / 4','9 / 16']);
let target=null,observer=null;
function dirty(id){$(id).dataset.changed='1'}
for(const id of controls)$(id).addEventListener('input',()=>{
 dirty(id);
 if(id.endsWith('-unit'))dirty(id.replace('-unit',''));
 if(id==='image-ratio'&&(ratios.has($(id).value)||$(id).value==='auto')){$('image-height').value='';dirty('image-height')}
 if(id==='image-shape'){
  $('image-rounding-wrap').hidden=$(id).value!=='rounded';
  if($(id).value==='circle'){$('image-ratio').value='1 / 1';dirty('image-ratio');$('image-height').value='';dirty('image-height')}
 }
});
function fillDimension(id,css,units){
 const match=css.trim().match(/^(\d+(?:\.\d+)?)(px|%|vh)$/);
 $(id).value=match&&units.includes(match[2])?match[1]:'';$(id+'-unit').value=match&&units.includes(match[2])?match[2]:units[0];
}
function selectValue(id,value,fallback){$(id).value=[...$(id).options].some(o=>o.value===value)?value:fallback}
function info(){
 if(!target)return;
 const computed=target.ownerDocument.defaultView.getComputedStyle(target);
 $('image-size-info').textContent='Na prévia: '+Math.round(parseFloat(computed.width)||0)+' × '+Math.round(parseFloat(computed.height)||0)+' px'+(target.naturalWidth?' · Arquivo: '+target.naturalWidth+' × '+target.naturalHeight+' px':'');
}
function fill(el){
 target=el;const computed=el.ownerDocument.defaultView.getComputedStyle(el);
 fillDimension('image-width',el.style.width,['%','px']);fillDimension('image-height',el.style.height,['px','vh']);
 $('image-width').placeholder='Automática';$('image-height').placeholder='Automática';
 selectValue('image-ratio',el.style.aspectRatio.replace(/\s*\/\s*/,' / '),'keep');
 selectValue('image-fit',computed.objectFit,'keep');
 selectValue('image-position',el.style.objectPosition||'keep','keep');
 $('image-shape').value=el.style.borderRadius==='50%'?'circle':parseFloat(computed.borderRadius)>0?'rounded':'rectangle';$('image-rounding').value=Math.round(parseFloat(computed.borderRadius))||24;$('image-rounding-wrap').hidden=$('image-shape').value!=='rounded';
 for(const id of controls)$(id).dataset.changed='';
 if(observer)observer.disconnect();if(typeof ResizeObserver==='function'){observer=new ResizeObserver(info);observer.observe(el)}info();$('image-preview').onload=()=>{if(target===el)info()};
}
function dimension(id,maxima){
 const input=$(id);if(!input.dataset.changed)return;
 if(input.value.trim()==='')return;
 const n=Number(input.value),unit=$(id+'-unit').value;
 if(!Number.isFinite(n)||!Object.hasOwn(maxima,unit)||n<1||n>maxima[unit])throw Error('Confira '+(id==='image-width'?'a largura':'a altura')+': use de 1 até '+(maxima[unit]||0)+' '+unit+'.');
}
function validate(){
 dimension('image-width',{'%':100,px:4000});dimension('image-height',{px:4000,vh:160});
 if($('image-shape').value==='rounded'&&(!Number.isFinite(Number($('image-rounding').value))||Number($('image-rounding').value)<0||Number($('image-rounding').value)>1000))throw Error('O arredondamento deve ficar entre 0 e 1000 px.');
}
function apply(el){
 validate();
 for(const id of ['image-width','image-height'])if($(id).dataset.changed){
  const css=id==='image-width'?'width':'height',value=$(id).value.trim();
  if(value)el.style[css]=Number(value)+$(id+'-unit').value;else if(css==='height')el.style.height='auto';else el.style.removeProperty(css);
  if(css==='width'&&value)el.style.maxWidth='100%';
 }
 if($('image-ratio').dataset.changed){const value=$('image-ratio').value;if(value==='auto')el.style.aspectRatio='auto';else if(ratios.has(value))el.style.aspectRatio=value;}
 if($('image-fit').dataset.changed&&['cover','contain','fill'].includes($('image-fit').value))el.style.objectFit=$('image-fit').value;
 if($('image-position').dataset.changed&&['center','top','bottom','left','right'].includes($('image-position').value))el.style.objectPosition=$('image-position').value;
 if($('image-shape').dataset.changed||$('image-rounding').dataset.changed){
  const shape=$('image-shape').value;
  if(shape==='rectangle')el.style.borderRadius='0';
  if(shape==='rounded')el.style.borderRadius=Number($('image-rounding').value)+'px';
  if(shape==='circle'){el.style.borderRadius='50%';el.style.aspectRatio='1 / 1';el.style.height='auto';el.style.objectFit='cover';}
 }
 info();
}
function reset(el){for(const key of ['width','height','max-width','aspect-ratio','object-fit','object-position','border-radius'])el.style.removeProperty(key);fill(el)}
window.DCASImageTools={fill,validate,apply,reset};
})();
