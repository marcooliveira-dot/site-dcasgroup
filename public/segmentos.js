(()=>{
  const segmentsYear=document.querySelector('#segments-year');
  if(segmentsYear)segmentsYear.textContent=new Date().getFullYear();

  // Preserve the actual links and any extra Studio content; only group the
  // five known, unambiguous destinations when each one occurs exactly once.
  const nav=document.querySelector('.segments-page .segments-jump');
  if(!nav||nav.dataset.dcasGrouped==='1'||nav.querySelector('.segments-jump-group'))return;
  const groups=[
    {key:'services',ids:['limpeza','jardinagem','servicos-de-suporte']},
    {key:'operations',ids:['industria','administrativo']}
  ];
  const anchors=[...nav.children].filter(element=>element.tagName==='A');
  const matched=new Map();
  for(const id of groups.flatMap(group=>group.ids)){
    const links=anchors.filter(anchor=>anchor.getAttribute('href')==='#'+id);
    if(links.length!==1||!document.getElementById(id))return;
    matched.set(id,links[0]);
  }

  const labels={
    pt:{services:'Serviços',operations:'Tipos de operação'},
    en:{services:'Services',operations:'Types of operation'},
    es:{services:'Servicios',operations:'Tipos de operación'}
  };
  const headings=new Map();
  const containers=groups.map(group=>{
    const container=document.createElement('div');
    container.className='segments-jump-group';
    container.setAttribute('role','group');
    const heading=document.createElement('p');
    heading.className='segments-jump-group__title';
    heading.id='dcas-segments-'+group.key+'-title';
    container.setAttribute('aria-labelledby',heading.id);
    const links=document.createElement('div');
    links.className='segments-jump-group__links';
    for(const id of group.ids)links.append(matched.get(id));
    container.append(heading,links);
    headings.set(group.key,heading);
    return container;
  });
  nav.prepend(...containers);
  nav.dataset.dcasGrouped='1';
  const updateLabels=()=>{
    const language=window.dcasI18n?.language||document.documentElement.lang.slice(0,2);
    const text=labels[language]||labels.pt;
    for(const [key,heading] of headings)if(heading.textContent!==text[key])heading.textContent=text[key];
  };
  updateLabels();
  window.addEventListener('dcas:languagechange',updateLabels);
})();
