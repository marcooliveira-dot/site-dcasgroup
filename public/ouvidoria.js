(()=>{
  const form=document.querySelector('#ouvidoria-form'),status=document.querySelector('#ouvidoria-status');
  if(!form||!status)return;

  // O Studio pode ter uma versão personalizada da página sem o aviso novo.
  // Acrescentamos apenas o aviso, preservando todos os textos já editados.
  if(!form.querySelector('[data-ouvidoria-send-notice]')){
    const notice=document.createElement('div');
    notice.className='ouvidoria-send-notice';
    notice.setAttribute('data-ouvidoria-send-notice','');
    const heading=document.createElement('strong');heading.textContent='Antes de enviar';
    const identification=document.createElement('p');identification.textContent='É necessário ter um aplicativo de e-mail configurado. Revise a mensagem e envie pelo aplicativo para concluir. Mesmo sem informar nome ou contato, o endereço remetente pode identificar você.';
    const confirmation=document.createElement('p');confirmation.textContent='O código gerado serve apenas como referência e não confirma o envio nem o recebimento. Se o aplicativo não abrir, escreva pelo serviço de e-mail que você utiliza para dcas@dcasgroup.com.';
    notice.append(heading,identification,confirmation);
    const submit=form.querySelector('button[type="submit"],input[type="submit"]');
    if(submit)submit.before(notice);else form.append(notice);
  }

  const protocol=()=>{const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('');const token=Math.random().toString(36).slice(2,6).toUpperCase();return `DCAS-${date}-${token}`};
  form.addEventListener('submit',event=>{
    event.preventDefault();if(!form.reportValidity())return;
    const data=new FormData(form),code=protocol(),value=name=>String(data.get(name)||'').trim(),lines=[`PROTOCOLO DE REFERÊNCIA: ${code}`,`Tipo de manifestação: ${value('tipo')}`,`Data aproximada: ${value('data')||'Não informada'}`,`Local ou unidade: ${value('local')||'Não informado'}`,'',`RELATO:`,value('relato'),'','IDENTIFICAÇÃO (opcional):',`Nome: ${value('nome')||'Não informado'}`,`E-mail para retorno: ${value('email')||'Não informado'}`];
    status.textContent=`Referência gerada: ${code}. Ela não confirma o envio nem o recebimento. Confira seu aplicativo de e-mail, revise a mensagem e envie para concluir.`;
    const subject=encodeURIComponent(`[Ouvidoria] ${value('tipo')} — ${code}`),body=encodeURIComponent(lines.join('\n'));
    window.location.href=`mailto:dcas@dcasgroup.com?subject=${subject}&body=${body}`;
  });
})();
