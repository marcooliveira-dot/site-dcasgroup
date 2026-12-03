// Aggregate topics only: no question text, visitor ID, IP or conversation history.
const analyticsDay=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
async function recordDaniloUsage(env,topic){
 if(!env.BUCKET||topic.id==='greeting')return;
 const day=analyticsDay(new Date()),key='assistant/analytics/'+day+'.json';
 try{for(let attempt=0;attempt<6;attempt++){
  const previous=await env.BUCKET.get(key);
  const data=previous?JSON.parse(await previous.text()):{day,topics:{}};
  const entry=data.topics[topic.id]||{title:topic.title,count:0,handoffs:0};
  entry.title=topic.title;entry.count++;entry.handoffs+=topic.handoff?1:0;data.topics[topic.id]=entry;
  const result=await env.BUCKET.put(key,JSON.stringify(data),{httpMetadata:{contentType:'application/json'},onlyIf:previous?{etagMatches:previous.etag}:{etagDoesNotMatch:'*'}});
  if(result)return;
  await new Promise(resolve=>setTimeout(resolve,20+Math.random()*80));
 }}catch{/* Statistics must never interrupt a chat response. */}
}
async function readDaniloAnalytics(env){
 const {config}=await readDaniloConfig(env),today=analyticsDay(new Date());
 const days=Array.from({length:30},(_,i)=>new Date(Date.parse(today+'T12:00:00Z')-(29-i)*86400000).toISOString().slice(0,10));
 const records=await Promise.all(days.map(async day=>{const object=await env.BUCKET?.get('assistant/analytics/'+day+'.json');return object?JSON.parse(await object.text()):{day,topics:{}}}));
 const topics=new Map(),daily=[];let totalQueries=0,unanswered=0;
 for(const record of records){let total=0;for(const [id,topic]of Object.entries(record.topics)){
  const current=topics.get(id)||{id,title:topic.title,count:0,handoffs:0};current.title=topic.title;current.count+=topic.count;current.handoffs+=topic.handoffs;topics.set(id,current);total+=topic.count;unanswered+=topic.handoffs;
 }totalQueries+=total;daily.push({day:record.day,count:total})}
 const activeAnswers=config.answers.filter(a=>a.enabled).length;
 return {periodDays:30,timeZone:'America/Sao_Paulo',totalQueries,answered:totalQueries-unanswered,unanswered,activeAnswers,pausedAnswers:config.answers.length-activeAnswers,totalAnswers:config.answers.length,daily,topQuestions:[...topics.values()].sort((a,b)=>b.count-a.count||a.title.localeCompare(b.title,'pt-BR')).slice(0,10),scope:'Consultas ao chat hospedado com painel. O GitHub Pages não envia estatísticas. Contagem por assunto, sem salvar mensagens. Testes feitos pelo Studio entram na contagem.'};
}
