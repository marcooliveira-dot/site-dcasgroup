(()=>{
  // Decoration is seasonal; no storage, tracking or extra network requests.
  const month=new Date().getMonth(),day=new Date().getDate();
  if(month!==11&&!(month===0&&day<=6))return;
  const header=document.querySelector('header.new-header');
  if(header&&!header.querySelector('.dcas-holiday-lights')){
    const lights=document.createElement('div');
    lights.className='dcas-holiday-lights';lights.setAttribute('aria-hidden','true');
    for(let i=0;i<18;i++){
      const bulb=document.createElement('span');bulb.style.setProperty('--bulb-step',i%4);lights.append(bulb);
    }
    header.append(lights);
  }
  const hero=document.querySelector('.cinematic');
  if(hero&&!hero.querySelector('.dcas-holiday-greeting')){
    const greeting=document.createElement('aside');greeting.className='dcas-holiday-greeting';greeting.setAttribute('aria-label','Mensagem de Natal da DCAS');
    greeting.innerHTML=`<svg viewBox="0 0 48 58" width="42" height="50" fill="none" aria-hidden="true"><path d="m24 2 1.8 4.4 4.7.4-3.6 3 1.1 4.6-4-2.5-4 2.5 1.1-4.6-3.6-3 4.7-.4Z" fill="#f5d992"/><path d="m24 13-11 14h6L9 40h8L5 51h38L31 40h8L29 27h6L24 13Z" fill="#c4e5ee"/><path d="m24 14 11 13h-6l10 13h-8l12 11H24V14Z" fill="#79b4d4"/><path d="M21 51h6v6h-6z" fill="#f5d992"/><path d="m16 31 16 6m-19 6 22 5" stroke="#fff3c9" stroke-width="1.5"/><circle cx="21" cy="28" r="1.8" fill="#f5d992"/><circle cx="30" cy="42" r="1.8" fill="#f5d992"/><circle cx="16" cy="47" r="1.8" fill="#f5d992"/></svg><div><strong>Boas festas!</strong><span>Feliz Natal, da nossa equipe para a sua.</span></div>`;
    hero.append(greeting);
  }
})();
