(()=>{
 const section=document.querySelector('[data-dcas-clients="1"]');
 if(!section)return;
 const track=section.querySelector('.clients-track'),group=section.querySelector('.clients-group'),button=section.querySelector('.clients-pause');
 if(!track||!group||!button)return;
 // The identical group completes the loop without a visible jump.
 const copy=group.cloneNode(true);copy.setAttribute('aria-hidden','true');copy.removeAttribute('aria-label');
 copy.querySelectorAll('img').forEach(img=>{img.alt='';img.loading='lazy'});track.append(copy);
 let paused=false,visible=false;
 const apply=()=>{
  section.toggleAttribute('data-paused',paused||!visible||document.hidden);
  button.setAttribute('aria-pressed',String(paused));
  button.setAttribute('aria-label',paused?'Retomar movimento dos logos':'Pausar movimento dos logos');
  button.querySelector('.clients-pause-label').textContent=paused?'Continuar':'Pausar';
  button.firstElementChild.textContent=paused?'▶':'Ⅱ';
 };
 new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;
   if(visible)group.querySelectorAll('img[loading="lazy"]').forEach(img=>img.loading='eager');
   apply();
 }).observe(section);
 button.addEventListener('click',()=>{paused=!paused;apply()});
 document.addEventListener('visibilitychange',apply);apply();
})();
