const menu=document.querySelector('#menu'),nav=document.querySelector('#nav');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');menu.textContent=open?'×':'☰'});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.textContent='☰';menu.setAttribute('aria-label','Abrir menu')}));const details=[['LIMPEZA PREDIAL','Um ambiente bem cuidado faz toda a diferença.','Limpeza predial e serviços gerais com profissionais selecionados de acordo com as necessidades do seu espaço.'],['PORTARIA, CONTROLE DE ACESSO E RECEPÇÃO','Uma boa experiência começa na chegada.','Profissionais para recepção, portaria e controle de acesso, com atenção à comunicação e à rotina do seu ambiente.'],['MANUTENÇÃO E JARDINAGEM','Cuidado com o que faz parte do seu dia a dia.','Serviços de manutenção e jardinagem planejados de acordo com as necessidades do seu espaço.'],['LOGÍSTICA E APOIO ADMINISTRATIVO','O apoio certo para a operação seguir em frente.','Suporte em logística, digitação e atividades de auxiliar administrativo, conforme a necessidade da sua empresa.']];document.querySelectorAll('[data-service]').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===0));b.addEventListener('click',()=>{document.querySelectorAll('[data-service]').forEach(c=>{c.classList.remove('active');c.setAttribute('aria-pressed','false')});b.classList.add('active');b.setAttribute('aria-pressed','true');['#detail-label','#detail-title','#detail-copy'].forEach((s,j)=>document.querySelector(s).textContent=details[i][j]);document.querySelector('#service-select').selectedIndex=i+1})});document.querySelector('#year').textContent=new Date().getFullYear();document.querySelector('#proposal').addEventListener('submit',e=>{e.preventDefault();const f=new FormData(e.target);const body=`Nome: ${f.get('nome')}\nE-mail: ${f.get('email')}\nServiço: ${f.get('servico')}\n\n${f.get('mensagem')}`;window.location.href='mailto:dcas@dcasgroup.com?subject='+encodeURIComponent('Solicitação de proposta — '+f.get('servico'))+'&body='+encodeURIComponent(body);document.querySelector('#form-status').textContent='Solicitação preparada. Se o aplicativo não abrir, escreva para dcas@dcasgroup.com ou ligue (11) 5200-1878.'});

const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
const shouldReduceMotion=()=>motionQuery.matches||!!window.dcasAccessibility?.reduceMotion;
function watchSection(element, update, rootMargin='0px'){
  if(!element)return;
  let visible=false;
  const sync=()=>update(visible&&!document.hidden);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()},{rootMargin}).observe(element);
  document.addEventListener('visibilitychange',sync);
  motionQuery.addEventListener('change',sync);
}

// Keep the current photo on screen until the next one has decoded.
const slides=[...document.querySelectorAll('.hero-slide')];
document.querySelectorAll('.slide-bottom,.slide-progress').forEach(el=>el.remove());
let slideIndex=0,slideTimer,slideGeneration=0,heroVisible=false,heroUserPaused=false;
const heroContent=document.querySelector('.hero-content');
const heroMotionControl=document.createElement('button');
heroMotionControl.type='button';heroMotionControl.className='hero-motion-control';heroMotionControl.setAttribute('aria-pressed',String(heroUserPaused));
heroContent?.append(heroMotionControl);
function syncHeroMotionControl(){if(!heroMotionControl)return;const reduced=shouldReduceMotion(),paused=heroUserPaused||reduced;heroMotionControl.textContent=paused?'Retomar imagens':'Pausar imagens';heroMotionControl.disabled=reduced;heroMotionControl.setAttribute('aria-label',reduced?'Troca de imagens pausada pela preferência de movimento':paused?'Retomar troca automática de imagens':'Pausar troca automática de imagens');heroMotionControl.setAttribute('aria-pressed',String(paused))}
function canAdvanceHero(){return heroVisible&&!heroUserPaused&&!shouldReduceMotion()&&slides.length>1}
function displaySlide(index){
  slideIndex=index;
  slides.forEach((slide,i)=>{
    slide.classList.toggle('is-active',i===index);
    slide.setAttribute('aria-hidden',String(i!==index));
  });
}
displaySlide(0);syncHeroMotionControl();
function scheduleHero(){
  clearTimeout(slideTimer);
  const generation=++slideGeneration;
  if(!canAdvanceHero())return;
  async function advance(){
    if(!canAdvanceHero()||generation!==slideGeneration)return;
    for(let step=1;step<slides.length;step++){
      const index=(slideIndex+step)%slides.length;
      const image=slides[index];
      if(image.dataset.slideSrc){
        image.src=image.dataset.slideSrc;
        delete image.dataset.slideSrc;
      }
      try{await image.decode()}catch{}
      if(generation!==slideGeneration)return;
      if(image.naturalWidth){displaySlide(index);break}
    }
    if(canAdvanceHero())slideTimer=setTimeout(advance,6000);
  }
  slideTimer=setTimeout(advance,6000);
}
heroMotionControl.addEventListener('click',()=>{heroUserPaused=!heroUserPaused;syncHeroMotionControl();scheduleHero()});
watchSection(document.querySelector('.hero-slides'),visible=>{heroVisible=visible;scheduleHero()});
window.addEventListener('dcas:motionchange',()=>{syncHeroMotionControl();scheduleHero()});
motionQuery.addEventListener('change',()=>{syncHeroMotionControl();scheduleHero()});

const kilnCards=[...document.querySelectorAll('.kiln-card')];kilnCards.forEach(card=>card.querySelector('.kiln-toggle').addEventListener('click',()=>{kilnCards.forEach(c=>{const active=c===card;c.classList.toggle('expanded',active);c.querySelector('.kiln-toggle').setAttribute('aria-expanded',String(active));c.querySelector('.kiln-toggle b').textContent=active?'−':'+';c.querySelector('.kiln-description').inert=!active})}));

// Arc-shaped segment carousel with drag, keyboard and motion controls.
// The original cards already wrap in arcRender. Keeping only that sequence
// prevents the same photo from appearing several times in a row.
const arcStage=document.querySelector('.arc-stage'),arcCards=[...document.querySelectorAll('.arc-card')],arcPause=document.querySelector('#arc-pause');
let arcOffset=0,arcUserPaused=false,arcHovered=false,arcDragging=false,arcPointer=null,arcLast=0,arcVisible=false,arcFrameId=0;
function arcRender(){const gap=window.innerWidth<761?250:300;arcCards.forEach((card,i)=>{let d=((i-arcOffset+arcCards.length/2)%arcCards.length+arcCards.length)%arcCards.length-arcCards.length/2;const hidden=Math.abs(d)>3;
if(card.getAttribute('aria-hidden')!==String(hidden)){
  card.style.visibility=hidden?'hidden':'visible';
  card.setAttribute('aria-hidden',String(hidden));
}
if(hidden)return;
const x=d*gap,angle=Math.max(-48,Math.min(48,d*12)),z=Math.min(200,d*d*23);card.style.transform=`translateX(calc(-50% + ${x}px)) translateZ(${z}px) rotateY(${-angle}deg)`;card.style.zIndex=String(100-Math.round(Math.abs(d)*10));})}
function arcSetPaused(){if(!arcPause)return;const reduced=shouldReduceMotion(),paused=arcUserPaused||reduced;arcPause.textContent=paused?'▶':'Ⅱ';arcPause.disabled=reduced;arcPause.setAttribute('aria-pressed',String(paused));arcPause.setAttribute('aria-label',reduced?'Segmentos pausados pela preferência de movimento':paused?'Retomar segmentos':'Pausar segmentos')}
function arcFrame(now){
  arcFrameId=0;
  if(!arcVisible||arcUserPaused||shouldReduceMotion()||arcHovered||arcDragging||document.hidden){arcLast=0;return}
  const dt=arcLast?Math.min(now-arcLast,60):0;
  arcLast=now;
  arcOffset=(arcOffset+dt*.00012)%arcCards.length;
  arcRender();
  resumeArc();
}
function resumeArc(){
  if(!arcFrameId&&arcVisible&&!arcUserPaused&&!shouldReduceMotion()&&!arcHovered&&!arcDragging)
    arcFrameId=requestAnimationFrame(arcFrame);
}
if(arcStage&&arcCards.length){
arcStage.addEventListener('pointerdown',event=>{if(event.button!==0)return;arcPointer={id:event.pointerId,startX:event.clientX,lastX:event.clientX,card:event.target.closest?.('.arc-card')||null,moved:false}});
arcStage.addEventListener('pointermove',event=>{const pointer=arcPointer;if(!pointer||pointer.id!==event.pointerId)return;if(!pointer.moved&&Math.abs(event.clientX-pointer.startX)<12)return;if(!pointer.moved){pointer.moved=true;arcDragging=true;arcStage.setPointerCapture(event.pointerId)}arcOffset-=(event.clientX-pointer.lastX)/(window.innerWidth<761?250:300);pointer.lastX=event.clientX;arcRender()});
function arcEndPointer(event){const pointer=arcPointer;if(!pointer||pointer.id!==event.pointerId)return;arcPointer=null;arcDragging=false;resumeArc();if(pointer.moved||event.type!=='pointerup')return;const card=event.target.closest?.('.arc-card')||pointer.card;if(card?.dataset.segmentLink)openSegment(card.dataset.segmentLink)}
['pointerup','pointercancel','lostpointercapture'].forEach(name=>arcStage.addEventListener(name,arcEndPointer));arcStage.addEventListener('mouseenter',()=>arcHovered=true);arcStage.addEventListener('mouseleave',()=>{arcHovered=false;resumeArc()});arcStage.addEventListener('focusin',()=>arcHovered=true);arcStage.addEventListener('focusout',()=>{arcHovered=false;resumeArc()});function arcMove(n){arcOffset=Math.round(arcOffset)+n;arcRender()}document.querySelector('#arc-prev')?.addEventListener('click',()=>arcMove(-1));document.querySelector('#arc-next')?.addEventListener('click',()=>arcMove(1));arcPause?.addEventListener('click',()=>{arcUserPaused=!arcUserPaused;arcSetPaused();resumeArc()});arcStage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();arcMove(e.key==='ArrowRight'?1:-1)}});const syncArcMotion=()=>{arcSetPaused();if(shouldReduceMotion()){cancelAnimationFrame(arcFrameId);arcFrameId=0;arcLast=0}else resumeArc()};motionQuery.addEventListener('change',syncArcMotion);window.addEventListener('dcas:motionchange',syncArcMotion);watchSection(arcStage,visible=>{arcVisible=visible;resumeArc()});
matchMedia('(max-width:760px)').addEventListener('change',arcRender);
arcSetPaused();arcRender();
}

/* Um toque abre o segmento; apenas um arraste horizontal move o carrossel. */
const arcSegmentLinks=['limpeza','jardinagem','servicos-de-suporte','industria','administrativo','limpeza','jardinagem','servicos-de-suporte','industria','administrativo'];
const arcSegmentLabels=['Limpeza e conservação','Jardinagem e áreas verdes','Serviços de suporte','Indústria e logística','Administrativo e recepção'];
const arcSegmentSummaries={
  limpeza:'Organizamos equipes, frequência e procedimentos de limpeza para áreas comuns, administrativas e operacionais, conforme a rotina de cada cliente.',
  jardinagem:'Cuidamos de jardins e áreas externas com conservação de canteiros, poda e limpeza, de acordo com as necessidades do espaço.',
  'servicos-de-suporte':'Apoiamos a operação com portaria, recepção, controle de acesso, copeiragem e zeladoria, conforme o escopo contratado.',
  industria:'Apoiamos ambientes industriais e logísticos com organização de áreas operacionais, limpeza e atividades ligadas à movimentação.',
  administrativo:'Oferecemos profissionais para recepção, atendimento, orientação de visitantes e apoio às rotinas administrativas.'
};
const segmentDialog=document.createElement('dialog');
segmentDialog.className='dcas-segment-dialog';
segmentDialog.setAttribute('aria-labelledby','dcas-segment-title');
segmentDialog.innerHTML='<div class="dcas-segment-dialog__content"><button class="dcas-segment-dialog__close" type="button" aria-label="Fechar resumo">×</button><span class="dcas-segment-dialog__eyebrow">SERVIÇOS DCAS</span><h2 id="dcas-segment-title"></h2><p class="dcas-segment-dialog__summary"></p><div class="dcas-segment-dialog__clients"><strong>Alguns clientes que contam com a DCAS</strong><ul><li>Camil</li><li>Frango Assado</li><li>Prysmian</li><li>Supergasbras</li></ul><small>O serviço prestado varia conforme o contrato de cada cliente.</small></div><a class="dcas-segment-dialog__more" href="segmentos.html">Conhecer este serviço <span aria-hidden="true">↗</span></a></div>';
document.body.append(segmentDialog);
segmentDialog.querySelector('button').addEventListener('click',()=>segmentDialog.close());
segmentDialog.addEventListener('click',event=>{if(event.target===segmentDialog)segmentDialog.close()});
function openSegment(slug){
  const index=arcSegmentLinks.indexOf(slug);
  if(index<0)return;
  segmentDialog.querySelector('h2').textContent=arcSegmentLabels[index%arcSegmentLabels.length];
  segmentDialog.querySelector('.dcas-segment-dialog__summary').textContent=arcSegmentSummaries[slug];
  segmentDialog.querySelector('.dcas-segment-dialog__more').href='segmentos.html#'+slug;
  arcHovered=true;
  if(!segmentDialog.open)segmentDialog.showModal();
}
segmentDialog.addEventListener('close',()=>{arcHovered=false;resumeArc()});
arcCards.forEach((card,index)=>{
  const slug=arcSegmentLinks[index],label=arcSegmentLabels[index%arcSegmentLabels.length];
  if(!slug)return;
  const destination='segmentos.html#'+slug;
  card.dataset.segmentLink=slug;
  card.dataset.segmentHref=destination;
  card.setAttribute('role','link');
  card.tabIndex=0;
  card.setAttribute('aria-label','Conhecer '+label);
  card.addEventListener('click',event=>{if(event.detail===0)openSegment(slug)});
  card.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();openSegment(slug)}});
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
  let actionPlanIndex=0,actionPlanTimer,actionPlanVisible=false;
  const setActionPlanStep=index=>actionPlanSteps.forEach((step,i)=>step.classList.toggle('is-active',i===index));
  const stopActionPlan=()=>{if(actionPlanTimer){clearInterval(actionPlanTimer);actionPlanTimer=undefined}};
  const startActionPlan=()=>{if(shouldReduceMotion()||actionPlanTimer)return;actionPlanTimer=setInterval(()=>{actionPlanIndex=(actionPlanIndex+1)%actionPlanSteps.length;setActionPlanStep(actionPlanIndex)},2200)};
  setActionPlanStep(0);
  watchSection(actionPlan,visible=>{
    actionPlanVisible=visible;
    if(visible||shouldReduceMotion())actionPlan.classList.add('is-visible');
    if(visible&&!shouldReduceMotion())startActionPlan();else stopActionPlan();
  });
  window.addEventListener('dcas:motionchange',()=>{if(shouldReduceMotion()){actionPlan.classList.add('is-visible');stopActionPlan()}else if(actionPlanVisible)startActionPlan()});
}

/* Diferenciais DCAS Group — navegação visual */
const dcasDifferentials=document.querySelector('[data-dcas-differentials]');
if(dcasDifferentials){
  const differentialOptions=[...dcasDifferentials.querySelectorAll('[data-differential]')];
  const differentialPanels=[...dcasDifferentials.querySelectorAll('[data-differential-panel]')];
  const differentialCount=dcasDifferentials.querySelector('.dcas-showcase__count b');
  const differentialMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let differentialIndex=0,differentialTimer;
  let inView=false,nearby=false,hovered=false,focused=false;
  function syncVideos(){
    differentialPanels.forEach((panel,i)=>{
      const video=panel.querySelector('video[data-video-parts]');
      if(!video)return;
      const active=i===differentialIndex;
      if(active&&nearby&&!video.hasAttribute('src')){
        video.autoplay=false;
        video.preload='metadata';
        video.muted=true;
        const prefix=video.dataset.videoPrefix;
        if(!/^[\w-]+\.part$/.test(prefix))return;
        video.src='assets/'+prefix.slice(0,-5)+'.mp4';
      }
      if(active&&inView&&video.src&&!shouldReduceMotion())video.play().catch(()=>{});
      else video.pause();
    });
  }
  const selectDifferential=index=>{
    differentialIndex=(index+differentialOptions.length)%differentialOptions.length;
    const name=differentialOptions[differentialIndex].dataset.differential;
    differentialOptions.forEach((option,i)=>{const active=i===differentialIndex;option.classList.toggle('is-active',active);option.setAttribute('aria-pressed',String(active))});
    differentialPanels.forEach(panel=>{const active=panel.dataset.differentialPanel===name;panel.classList.toggle('is-active',active);panel.setAttribute('aria-hidden',String(!active))});
    syncVideos();
    if(differentialCount)differentialCount.textContent=String(differentialIndex+1).padStart(2,'0');
  };
  const stopDifferentials=()=>{if(differentialTimer){clearInterval(differentialTimer);differentialTimer=undefined}};
  function schedule(){
    stopDifferentials();
    if(inView&&!hovered&&!focused&&!shouldReduceMotion())
      differentialTimer=setInterval(()=>selectDifferential(differentialIndex+1),4800);
  }
  differentialOptions.forEach((option,index)=>option.addEventListener('click',()=>{selectDifferential(index);schedule()}));
  dcasDifferentials.addEventListener('mouseenter',()=>{hovered=true;schedule()});
  dcasDifferentials.addEventListener('mouseleave',()=>{hovered=false;schedule()});
  dcasDifferentials.addEventListener('focusin',()=>{focused=true;schedule()});
  dcasDifferentials.addEventListener('focusout',event=>{focused=dcasDifferentials.contains(event.relatedTarget);schedule()});
  selectDifferential(0);
  watchSection(dcasDifferentials,visible=>{nearby=visible;syncVideos()},'400px 0px');
  watchSection(dcasDifferentials,visible=>{inView=visible;syncVideos();schedule()});
  window.addEventListener('dcas:motionchange',()=>{syncVideos();schedule()});
}
