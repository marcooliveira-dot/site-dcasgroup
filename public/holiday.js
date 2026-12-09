(()=>{
  // Decoration is seasonal; no storage, tracking or extra network requests.
  const now=new Date(),month=now.getMonth(),day=now.getDate();
  if(month!==11&&!(month===0&&day<=6))return;
  document.querySelectorAll('.dcas-holiday-greeting').forEach(message=>message.remove());
  const header=document.querySelector('header.new-header');
  if(header&&!header.querySelector('.dcas-holiday-lights')){
    const lights=document.createElement('div');
    lights.className='dcas-holiday-lights';lights.setAttribute('aria-hidden','true');
    for(let i=0;i<18;i++){
      const bulb=document.createElement('span');bulb.style.setProperty('--bulb-step',i%4);lights.append(bulb);
    }
    header.append(lights);
  }
  if(header&&!header.querySelector('.dcas-holiday-sign')){
    const sign=document.createElement('div');sign.className='dcas-holiday-sign';sign.textContent='HOHOHO';
    header.append(sign);
  }
  if(!document.querySelector('.dcas-holiday-snow')){
    const snow=document.createElement('div');snow.className='dcas-holiday-snow';snow.setAttribute('aria-hidden','true');snow.inert=true;
    for(let i=0;i<36;i++){
      const flake=document.createElement('span');
      flake.style.cssText=`--flake-x:${(i*29+7)%100}%;--flake-size:${2+i%4}px;--flake-time:${12+i%11}s;--flake-delay:-${(i*7)%23}s;--flake-drift:${(i%7-3)*15}px;--flake-opacity:${.35+(i%5)*.1}`;
      snow.append(flake);
    }
    const pauseSnow=()=>snow.toggleAttribute('data-paused',document.hidden);
    document.addEventListener('visibilitychange',pauseSnow);pauseSnow();document.body.append(snow);
  }
})();
