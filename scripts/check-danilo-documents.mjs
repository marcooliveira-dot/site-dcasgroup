import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const source=await fs.readFile(new URL('../dist/server/index.js',import.meta.url),'utf8');
const server=await import('data:text/javascript;base64,'+Buffer.from(source+'\nexport {defaultDaniloConfig,guidedDanilo,validateDaniloConfig};').toString('base64'));
const config=server.validateDaniloConfig(server.defaultDaniloConfig());
assert.equal(config.answers.length,45);
for(const [question,id,pattern] of [
 ['Quem trabalha na TI?','doc-ti',/André.*Marco e Vitor/],
 ['Qual o telefone da equipe de TI?','doc-ti',/telefones diretos.*não foram cadastrados/],
 ['Quem cuida dos benefícios?','doc-beneficios',/Gestão de Benefícios/],
 ['Preciso falar com o DP','doc-dp',/pendente de confirmação/],
 ['Quem é a gerente administrativa?','doc-administrativo',/pendente de confirmação/],
 ['Quem cuida do desligamento?','doc-desligamento',/pendentes de confirmação/],
 ['Quem é responsável pelo ponto?','doc-ponto-equipe',/pendentes de confirmação/],
 ['Quem é a CEO da DCAS?','doc-direcao',/Daniela Lozano/],
 ['Quem é o Head de Operações?','doc-operacoes',/João/],
 ['Quantas vagas abertas no Frango Assado de Caieiras?','doc-vagas',/não são vagas abertas confirmadas/],
 ['Quem cuida do Frango Assado de Caieiras?','doc-escopos',/não vou atribuir um supervisor/],
 ['Como funciona a terceirização?','doc-modelo',/gestão preventiva/],
 ['Qual é o processo operacional?','doc-processo',/escopo, recrutamento, admissão/],
 ['Faça uma simulação de rescisão','doc-calculos',/não estão ativos/],
 ['Qual o telefone do setor?','doc-contatos-setores',/não trazem telefones diretos/],
 ['Quantos clientes a DCAS tem?','doc-institucional',/mais de 218 clientes/]
]){
 const result=server.guidedDanilo(question,config);
 assert.equal(result.id,id,question);assert.match(result.answer,pattern,question);
}
assert.equal(server.guidedDanilo('Qual meu salário?',config).handoff,true);
assert.equal(server.guidedDanilo('Quem é Rogério?',config).handoff,true);
assert.equal(server.guidedDanilo('Quem é uma pessoa não cadastrada?',config).handoff,true);
// Upgrade existing Studio settings without replacing editorial answers, then keep
// deletion/pause decisions when the owner saves the upgraded version.
let saved={...config,knowledgeVersion:0,answers:config.answers.slice(0,13)};
saved.answers[0].answer='Serviços personalizados pelo administrador.';
let value=JSON.stringify(saved),etag='old';
const bucket={async list(){return {objects:[],truncated:false}},async get(key){return key==='assistant/config.json'?{etag,text:async()=>value}:null},async put(key,next,options){assert.equal(options.onlyIf.etagMatches,etag);value=next;etag='new';return {etag}}};
const request=(method='GET',body,tag)=>new Request('https://dcas.test/api/editor/danilo-config',{method,headers:{'oai-authenticated-user-email':'marco.oliveira@dcasgroup.com',Origin:'https://dcas.test','X-DCAS-Editor':'1','Content-Type':'application/json',...(tag?{'If-Match':tag}:{})},body});
let response=await server.default.fetch(request(),{BUCKET:bucket});let data=await response.json();
assert.equal(data.config.answers.length,45);assert.equal(data.config.answers[0].answer,saved.answers[0].answer);
assert.equal(data.config.answers.find(a=>a.id==='doc-ti').source.includes('ESTRUTURA DE SETORES'),true);
data.config.answers=data.config.answers.filter(a=>a.id!=='doc-ti');
data.config.answers.find(a=>a.id==='doc-direcao').enabled=false;
response=await server.default.fetch(request('PUT',JSON.stringify(data.config),data.etag),{BUCKET:bucket});assert.equal(response.status,200);
response=await server.default.fetch(request(),{BUCKET:bucket});data=await response.json();
assert.equal(data.config.answers.some(a=>a.id==='doc-ti'),false);
assert.equal(data.config.answers.find(a=>a.id==='doc-direcao').enabled,false);
assert.equal(data.config.answers.find(a=>a.id==='doc-operacoes').source.includes('Organograma'),true);
console.log('Documentos Danilô: 16 perguntas, responsáveis pendentes, dados individuais, migração do Studio, fontes, pausa e exclusão: OK.');
