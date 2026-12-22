(()=>{
  const initialize=()=>{
  if(window.dcasAccessibility)return;
  const root=document.documentElement,storageKey='dcas-accessibility-preferences-v1';
  const canPersist=()=>!!window.dcasPrivacy?.canStorePreferences;
  const read=()=>{try{return JSON.parse((canPersist()?localStorage:sessionStorage).getItem(storageKey)||'{}')}catch{return {}}};
  const state={text:false,contrast:false,motion:false,...read()};
  const say=text=>{const status=document.querySelector('#dcas-accessibility-status');if(status)status.textContent=text};
  const save=()=>{try{(canPersist()?localStorage:sessionStorage).setItem(storageKey,JSON.stringify(state))}catch{}};
  const pauseMedia=()=>document.querySelectorAll('video').forEach(video=>{if(state.motion)video.pause()});
  const apply=(announce='')=>{
    root.classList.toggle('dcas-a11y-text-large',!!state.text);
    root.classList.toggle('dcas-a11y-high-contrast',!!state.contrast);
    root.classList.toggle('dcas-a11y-reduced-motion',!!state.motion);
    pauseMedia();
    document.querySelectorAll('[data-dcas-a11y]').forEach(button=>{const key=button.dataset.dcasA11y;button.setAttribute('aria-pressed',String(!!state[key]));const label=button.querySelector('.dcas-accessibility__state');if(label)label.textContent=state[key]?'Ativo':'Inativo'});
    window.dispatchEvent(new CustomEvent('dcas:motionchange',{detail:{reduced:!!state.motion}}));
    if(announce)say(announce);
  };
  const main=document.querySelector('main');
  if(main){if(!main.id)main.id='dcas-main-content';main.setAttribute('tabindex','-1');const skip=document.createElement('a');skip.className='dcas-skip-link';skip.href='#'+main.id;skip.textContent='Pular para o conteúdo principal';document.body.prepend(skip)}
  document.querySelectorAll('.arc-card img').forEach(image=>image.alt='');
  document.querySelectorAll('img:not([alt])').forEach(image=>image.alt='');
  document.querySelectorAll('a[target="_blank"]').forEach(link=>{if(!/nova aba/i.test(link.getAttribute('aria-label')||'')){const text=(link.getAttribute('aria-label')||link.textContent||'Link').trim();link.setAttribute('aria-label',text+' (abre em nova aba)')}});
  const toolbar=document.createElement('aside');toolbar.className='dcas-accessibility';toolbar.setAttribute('aria-label','Recursos de acessibilidade');toolbar.innerHTML='<button class="dcas-accessibility__trigger" type="button" aria-label="Abrir recursos de acessibilidade" aria-keyshortcuts="Alt+Shift+A" aria-expanded="false" aria-controls="dcas-accessibility-panel"><span class="dcas-accessibility__icon" aria-hidden="true">A</span><span><strong>Acessibilidade</strong><small>Leitura e movimento</small></span></button><section id="dcas-accessibility-panel" class="dcas-accessibility__panel" hidden aria-label="Preferências de acessibilidade"><div class="dcas-accessibility__heading"><div><h2>Recursos de acessibilidade</h2><p>Ajuste a leitura e o movimento do site.</p></div><button class="dcas-accessibility__close" type="button" aria-label="Fechar recursos de acessibilidade">×</button></div><div class="dcas-accessibility__options"><button class="dcas-accessibility__option" data-dcas-a11y="text" type="button" aria-pressed="false"><span>Texto maior<small>Aumenta a leitura em todo o site.</small></span><b class="dcas-accessibility__state">Inativo</b></button><button class="dcas-accessibility__option" data-dcas-a11y="contrast" type="button" aria-pressed="false"><span>Alto contraste<small>Fortalece cores e separação visual.</small></span><b class="dcas-accessibility__state">Inativo</b></button><button class="dcas-accessibility__option" data-dcas-a11y="motion" type="button" aria-pressed="false"><span>Reduzir movimento<small>Pausa vídeos e reduz animações.</small></span><b class="dcas-accessibility__state">Inativo</b></button></div><button class="dcas-accessibility__reset" type="button">Restaurar ajustes</button><p class="dcas-accessibility__note">Atalho: Alt + Shift + A. As preferências ficam apenas nesta visita, ou podem ser lembradas se você permitir preferências de navegação.</p></section><p id="dcas-accessibility-status" class="dcas-sr-only" role="status" aria-live="polite" aria-atomic="true"></p>';
  document.body.append(toolbar);
  const trigger=toolbar.querySelector('.dcas-accessibility__trigger'),panel=toolbar.querySelector('.dcas-accessibility__panel'),close=toolbar.querySelector('.dcas-accessibility__close');
  const open=next=>{panel.hidden=!next;trigger.setAttribute('aria-expanded',String(next));if(next)close.focus()};
  trigger.addEventListener('click',()=>open(panel.hidden));close.addEventListener('click',()=>{open(false);trigger.focus()});
  toolbar.querySelectorAll('[data-dcas-a11y]').forEach(button=>button.addEventListener('click',()=>{const key=button.dataset.dcasA11y;state[key]=!state[key];save();apply((key==='text'?'Texto maior':key==='contrast'?'Alto contraste':'Redução de movimento')+(state[key]?' ativado.':' desativado.'))}));
  toolbar.querySelector('.dcas-accessibility__reset').addEventListener('click',()=>{state.text=false;state.contrast=false;state.motion=false;save();apply('Ajustes de acessibilidade restaurados.')});
  document.addEventListener('keydown',event=>{if(event.altKey&&event.shiftKey&&event.key.toLowerCase()==='a'){event.preventDefault();open(true);close.focus()}if(event.key==='Escape'&&!panel.hidden){open(false);trigger.focus()}});
  window.addEventListener('dcas:privacychange',event=>{if(!event.detail?.preferences){try{localStorage.removeItem(storageKey)}catch{}}});
  window.dcasAccessibility={get reduceMotion(){return !!state.motion},get highContrast(){return !!state.contrast},open:()=>open(true),reset:()=>{state.text=false;state.contrast=false;state.motion=false;apply()}};
  root.dataset.dcasAccessibilityReady='true';
  apply();
  };
  if(document.body)initialize();else document.addEventListener('DOMContentLoaded',initialize,{once:true});
})();
