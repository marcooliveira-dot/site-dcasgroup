const menu=document.querySelector('#menu'),nav=document.querySelector('#nav');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');menu.textContent=open?'×':'☰'});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.textContent='☰';menu.setAttribute('aria-label','Abrir menu')}));const details=[['LIMPEZA PREDIAL','Um ambiente bem cuidado faz toda a diferença.','Limpeza predial e serviços gerais com profissionais selecionados de acordo com as necessidades do seu espaço.'],['PORTARIA, CONTROLE DE ACESSO E RECEPÇÃO','Uma boa experiência começa na chegada.','Profissionais para recepção, portaria e controle de acesso, com atenção à comunicação e à rotina do seu ambiente.'],['MANUTENÇÃO E JARDINAGEM','Cuidado com o que faz parte do seu dia a dia.','Serviços de manutenção e jardinagem planejados de acordo com as necessidades do seu espaço.'],['LOGÍSTICA E APOIO ADMINISTRATIVO','O apoio certo para a operação seguir em frente.','Suporte em logística, digitação e atividades de auxiliar administrativo, conforme a necessidade da sua empresa.']];document.querySelectorAll('[data-service]').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===0));b.addEventListener('click',()=>{document.querySelectorAll('[data-service]').forEach(c=>{c.classList.remove('active');c.setAttribute('aria-pressed','false')});b.classList.add('active');b.setAttribute('aria-pressed','true');['#detail-label','#detail-title','#detail-copy'].forEach((s,j)=>document.querySelector(s).textContent=details[i][j]);document.querySelector('#service-select').selectedIndex=i+1})});document.querySelector('#year').textContent=new Date().getFullYear();document.querySelector('#proposal').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);const body=`Nome: ${f.get('nome')}\nE-mail: ${f.get('email')}\nServiço: ${f.get('servico')}\n\n${f.get('mensagem')}`;window.location.href='mailto:comercial@dcasgroup.com?subject='+encodeURIComponent('Solicitação de proposta — '+f.get('servico'))+'&body='+encodeURIComponent(body);document.querySelector('#form-status').textContent='Solicitação preparada. Se o aplicativo não abrir, escreva para comercial@dcasgroup.com ou ligue (11) 5200-1878.'});

// Hero slideshow. Keep photo, counter and controls in sync.
const slides=[...document.querySelectorAll('.hero-slide')];
const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
let slideIndex=0,slideTimer=null;
document.querySelectorAll('.slide-bottom,.slide-progress').forEach(el=>el.remove());
function displaySlide(index){if(!slides.length)return;slideIndex=(index+slides.length)%slides.length;slides.forEach((slide,i)=>{slide.classList.toggle('is-active',i===slideIndex);slide.setAttribute('aria-hidden',String(i!==slideIndex))})}
function scheduleSlides(){clearInterval(slideTimer);slideTimer=null;if(slides.length>1&&!motionQuery.matches&&!document.hidden)slideTimer=setInterval(()=>displaySlide(slideIndex+1),6000)}
document.addEventListener('visibilitychange',scheduleSlides);motionQuery.addEventListener('change',scheduleSlides);displaySlide(0);scheduleSlides();

const kilnCards=[...document.querySelectorAll('.kiln-card')];kilnCards.forEach(card=>card.querySelector('.kiln-toggle').addEventListener('click',()=>{kilnCards.forEach(c=>{const active=c===card;c.classList.toggle('expanded',active);c.querySelector('.kiln-toggle').setAttribute('aria-expanded',String(active));c.querySelector('.kiln-toggle b').textContent=active?'−':'+';c.querySelector('.kiln-description').inert=!active})}));

// Arc-shaped segment carousel with drag, keyboard and motion controls.
// The original cards already wrap in arcRender. Keeping only that sequence
// prevents the same photo from appearing several times in a row.
const arcStage=document.querySelector('.arc-stage'),arcCards=[...document.querySelectorAll('.arc-card')],arcPause=document.querySelector('#arc-pause');
let arcOffset=0,arcUserPaused=motionQuery.matches,arcHovered=false,arcDragging=false,arcPointer=null,arcLast=0,arcVisible=true;
function arcRender(){const gap=window.innerWidth<761?250:300;arcCards.forEach((card,i)=>{let d=((i-arcOffset+arcCards.length/2)%arcCards.length+arcCards.length)%arcCards.length-arcCards.length/2;const x=d*gap,angle=Math.max(-48,Math.min(48,d*12)),z=Math.min(200,d*d*23);card.style.transform=`translateX(calc(-50% + ${x}px)) translateZ(${z}px) rotateY(${-angle}deg)`;card.style.zIndex=String(100-Math.round(Math.abs(d)*10));card.style.visibility=Math.abs(d)>3?'hidden':'visible';card.setAttribute('aria-hidden',String(Math.abs(d)>3))})}
function arcSetPaused(){if(!arcPause)return;arcPause.textContent=arcUserPaused?'▶':'Ⅱ';arcPause.setAttribute('aria-pressed',String(arcUserPaused));arcPause.setAttribute('aria-label',arcUserPaused?'Retomar segmentos':'Pausar segmentos')}
function arcFrame(now){const dt=arcLast?Math.min(now-arcLast,60):0;arcLast=now;if(!arcUserPaused&&!arcHovered&&!arcDragging&&arcVisible&&!document.hidden)arcOffset=(arcOffset+dt*.00012)%arcCards.length;arcRender();requestAnimationFrame(arcFrame)}
arcStage.addEventListener('pointerdown',event=>{if(event.button!==0)return;arcPointer={id:event.pointerId,startX:event.clientX,lastX:event.clientX,card:event.target.closest?.('.arc-card')||null,moved:false}});
arcStage.addEventListener('pointermove',event=>{const pointer=arcPointer;if(!pointer||pointer.id!==event.pointerId)return;if(!pointer.moved&&Math.abs(event.clientX-pointer.startX)<12)return;if(!pointer.moved){pointer.moved=true;arcDragging=true;arcStage.setPointerCapture(event.pointerId)}arcOffset-=(event.clientX-pointer.lastX)/(window.innerWidth<761?250:300);pointer.lastX=event.clientX;arcRender()});
function arcEndPointer(event){const pointer=arcPointer;if(!pointer||pointer.id!==event.pointerId)return;arcPointer=null;arcDragging=false;if(pointer.moved||event.type!=='pointerup')return;const card=event.target.closest?.('.arc-card')||pointer.card;const destination=card?.dataset.segmentHref;if(destination)window.location.assign(destination)}
['pointerup','pointercancel','lostpointercapture'].forEach(name=>arcStage.addEventListener(name,arcEndPointer));arcStage.addEventListener('mouseenter',()=>arcHovered=true);arcStage.addEventListener('mouseleave',()=>arcHovered=false);arcStage.addEventListener('focusin',()=>arcHovered=true);arcStage.addEventListener('focusout',()=>arcHovered=false);function arcMove(n){arcOffset=Math.round(arcOffset)+n;arcRender()}document.querySelector('#arc-prev')?.addEventListener('click',()=>arcMove(-1));document.querySelector('#arc-next')?.addEventListener('click',()=>arcMove(1));arcPause?.addEventListener('click',()=>{arcUserPaused=!arcUserPaused;arcSetPaused()});arcStage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();arcMove(e.key==='ArrowRight'?1:-1)}});motionQuery.addEventListener('change',e=>{arcUserPaused=e.matches;arcSetPaused()});new IntersectionObserver(entries=>arcVisible=entries[0].isIntersecting).observe(arcStage);arcSetPaused();arcRender();requestAnimationFrame(arcFrame);

/* Um toque abre o segmento; apenas um arraste horizontal move o carrossel. */
const arcSegmentLinks=['limpeza','jardinagem','servicos-de-suporte','industria','administrativo','limpeza','jardinagem','servicos-de-suporte','industria','administrativo'];
const arcSegmentLabels=['Limpeza e conservação','Jardinagem e áreas verdes','Serviços de suporte','Indústria e logística','Administrativo e recepção'];
arcCards.forEach((card,index)=>{
  const slug=arcSegmentLinks[index],label=arcSegmentLabels[index%arcSegmentLabels.length];
  if(!slug)return;
  const destination='segmentos.html#'+slug;
  card.dataset.segmentLink=slug;
  card.dataset.segmentHref=destination;
  card.setAttribute('role','link');
  card.tabIndex=0;
  card.setAttribute('aria-label','Conhecer '+label);
  const openSegment=()=>window.location.assign(destination);
  card.addEventListener('click',event=>{if(event.detail===0)openSegment()});
  card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();openSegment()}});
});

/* A página de segmentos também aparece no menu, além de abrir pelos cartões da Home. */
const siteMenu=document.querySelector('#nav');
const hasSegmentsLink=[...(siteMenu?.querySelectorAll('a')||[])].some(link=>/\/?segmentos\.html(?:$|#)/.test(link.getAttribute('href')||''));
if(siteMenu&&!hasSegmentsLink){
  const segmentsMenuLink=document.createElement('a');
  segmentsMenuLink.href='segmentos.html';
  segmentsMenuLink.textContent='Segmentos';
  segmentsMenuLink.dataset.dcasSegmentsMenu='1';
  const servicesMenuLink=[...siteMenu.querySelectorAll('a')].find(link=>(link.getAttribute('href')||'').includes('#servicos'));
  if(servicesMenuLink)servicesMenuLink.insertAdjacentElement('afterend',segmentsMenuLink);else siteMenu.append(segmentsMenuLink);
}

/* Plano em ação */
const actionPlan=document.querySelector('[data-action-plan]');
if(actionPlan){
  const actionPlanSteps=[...actionPlan.querySelectorAll('.action-plan-step')];
  const actionPlanMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let actionPlanIndex=0,actionPlanTimer;
  const setActionPlanStep=index=>actionPlanSteps.forEach((step,i)=>step.classList.toggle('is-active',i===index));
  const stopActionPlan=()=>{if(actionPlanTimer){clearInterval(actionPlanTimer);actionPlanTimer=undefined}};
  const startActionPlan=()=>{if(actionPlanMotion.matches||actionPlanTimer)return;actionPlanTimer=setInterval(()=>{actionPlanIndex=(actionPlanIndex+1)%actionPlanSteps.length;setActionPlanStep(actionPlanIndex)},2200)};
  const revealActionPlan=entry=>{if(entry.isIntersecting){actionPlan.classList.add('is-visible');startActionPlan()}else stopActionPlan()};
  setActionPlanStep(0);
  if(actionPlanMotion.matches){actionPlan.classList.add('is-visible')}else new IntersectionObserver(entries=>entries.forEach(revealActionPlan),{threshold:.34}).observe(actionPlan);
  actionPlanMotion.addEventListener('change',event=>{stopActionPlan();if(event.matches){actionPlan.classList.add('is-visible');setActionPlanStep(0)}else startActionPlan()});
}

/* Diferenciais DCAS Group — navegação visual */
const dcasDifferentials=document.querySelector('[data-dcas-differentials]');
if(dcasDifferentials){
  const differentialOptions=[...dcasDifferentials.querySelectorAll('[data-differential]')];
  const differentialPanels=[...dcasDifferentials.querySelectorAll('[data-differential-panel]')];
  const differentialCount=dcasDifferentials.querySelector('.dcas-showcase__count b');
  const differentialMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let differentialIndex=0,differentialTimer;
  const selectDifferential=index=>{
    differentialIndex=(index+differentialOptions.length)%differentialOptions.length;
    const name=differentialOptions[differentialIndex].dataset.differential;
    differentialOptions.forEach((option,i)=>{const active=i===differentialIndex;option.classList.toggle('is-active',active);option.setAttribute('aria-pressed',String(active))});
    differentialPanels.forEach(panel=>{const active=panel.dataset.differentialPanel===name;panel.classList.toggle('is-active',active);panel.setAttribute('aria-hidden',String(!active))});
    if(differentialCount)differentialCount.textContent=String(differentialIndex+1).padStart(2,'0');
  };
  const stopDifferentials=()=>{if(differentialTimer){clearInterval(differentialTimer);differentialTimer=undefined}};
  const startDifferentials=()=>{if(differentialMotion.matches||differentialTimer)return;differentialTimer=setInterval(()=>selectDifferential(differentialIndex+1),4800)};
  differentialOptions.forEach((option,index)=>option.addEventListener('click',()=>{selectDifferential(index);stopDifferentials();startDifferentials()}));
  dcasDifferentials.addEventListener('mouseenter',stopDifferentials);
  dcasDifferentials.addEventListener('mouseleave',startDifferentials);
  dcasDifferentials.addEventListener('focusin',stopDifferentials);
  dcasDifferentials.addEventListener('focusout',event=>{if(!dcasDifferentials.contains(event.relatedTarget))startDifferentials()});
  selectDifferential(0);startDifferentials();
  differentialMotion.addEventListener('change',event=>{stopDifferentials();if(!event.matches)startDifferentials()});
}

/* Vídeos distribuídos em partes para carregamento confiável. */
document.querySelectorAll('[data-video-parts]').forEach(video=>{
  const partCount=Number(video.dataset.videoParts||0);
  const prefix=video.dataset.videoPrefix||'';
  if(partCount<1||!prefix)return;
  const paths=Array.from({length:partCount},(_,index)=>'/assets/'+prefix+String(index).padStart(2,'0'));
  Promise.all(paths.map(path=>fetch(path).then(response=>{if(!response.ok)throw new Error('Vídeo indisponível');return response.arrayBuffer()})))
    .then(parts=>{video.src=URL.createObjectURL(new Blob(parts,{type:'video/mp4'}));return video.play()})
    .catch(()=>{});
});
