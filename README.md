# DCAS Group — site e painel administrativo

## Painel
Acesse `/admin` na versão hospedada. Acesso restrito às contas `marco.oliveira@dcasgroup.com`, `vitor.oliveira020191@gmail.com` e `andre.manfredini@dcasgroup.com` via identidade do ChatGPT Sites. Todas também precisam estar na lista de acesso do Site. O painel permite editar as duas páginas, textos, links, imagens, HTML, cards e seções. As mudanças publicadas são persistidas em R2; a versão anterior pode ser restaurada. Não há senha no código do navegador.

## Estrutura
- `public/`: HTML, CSS, JavaScript e imagens iniciais.
- `worker/index.js`: autorização, upload e persistência.
- `scripts/build-cms.py`: gera `dist/server/index.js`, incorporando os assets.
- `.openai/hosting.json`: configuração da hospedagem Sites e binding R2 `BUCKET`.

## Verificação e build
```sh
node scripts/check-cms.mjs
python3 scripts/build-cms.py
```

O deploy deve executar o Worker gerado, com o bucket `BUCKET` e os cabeçalhos de identidade confiáveis da plataforma. Não exponha este Worker diretamente em um host que aceite cabeçalhos de identidade enviados por visitantes sem validação. O frontend estático sozinho não oferece o painel persistente.

Os HTMLs salvos pelo painel substituem os modelos de `public/` em tempo de execução e não alteram o GitHub. Mudanças de conteúdo feitas pelo painel continuam em R2 após novos deploys. Para exportar o conteúdo atual, use “Baixar HTML atual” em cada página. Currículos e orçamento continuam usando preparação de e-mail.

## Danilô
O widget é incluído automaticamente nas páginas públicas pelo Worker. Sem `OPENAI_API_KEY`, responde com busca por termos em uma base editorial de informações da DCAS (modo guia), com retorno para o comercial quando não há informação. A rota tem integração opcional com a Responses API, habilitada somente quando a chave estiver configurada como segredo do servidor; `OPENAI_MODEL` pode selecionar o modelo. A conversa não é persistida. A base está em `worker/index.js` e `worker/knowledge-documents.json`; `worker/danilo.js` é a cópia de referência da implementação inicial. Mantenha a base do Worker atualizada quando serviços e informações mudarem.

### Documentos incorporados em 03/12/2026

A importação editorial em `worker/knowledge-documents.json` adiciona 32 respostas extraídas de BASE DE CONHECIMENTO, ESTRUTURA DE SETORES e Organograma completo. Cada resposta mantém sua referência de documento/página, exibida no editor. Os PDFs originais e os arquivos de OCR não são publicados.

O proprietário confirmou que gerência administrativa, liderança de DP, desligamento e ponto devem permanecer com responsáveis pendentes em razão de divergências. Outras vinculações não confirmadas no documento de setores também não são apresentadas como fatos. TI: André (líder), Marco e Vitor. Exemplos de vagas, cadastros e cálculos dos PDFs são propostas futuras, não dados reais ou integrações ativas.

Configurações existentes recebem apenas respostas documentais ausentes quando sua versão é anterior a `20261203`, preservando respostas personalizadas, saudação e modo. Ao salvar no Studio, a versão é persistida; exclusões e pausas posteriores são respeitadas. O limite continua sendo 100 respostas. A exportação para GitHub Pages inclui a base editorial padrão; alterações posteriores no Studio permanecem no servidor.

Validação: `python3 scripts/build-cms.py`, `node scripts/check-cms.mjs`, `node scripts/check-danilo-documents.mjs` e `node scripts/build-github-pages.mjs`.

### Configurações da Danilô no Studio

Abra `/admin` com a conta administradora e clique em **Danilô · Inteligência artificial**. A aba permite adicionar, editar, pausar e excluir até 100 respostas com título, palavras-chave, texto e link. Em Configurações, personalize a saudação, a resposta padrão e o modo de atendimento. O teste consulta a base já salva.

A configuração persiste no R2 em `assistant/config.json`, separada do conteúdo das páginas. Alterações usam controle de versão por ETag, acesso de administrador e verificação de origem. Nenhuma chave de API é exposta ao navegador. O modo padrão usa palavras-chave; IA generativa só pode ser ativada quando `OPENAI_API_KEY` estiver configurada no servidor. Alterações de conteúdo feitas no Studio ficam no R2, não no Git.

### Assinatura digital e sistemas DCAS

`assinatura-digital.html` apresenta a ZapSign com orientações baseadas na Central de Ajuda oficial. `sistemas-dcas.html` reúne os acessos a Gestão de Estoque e Facilities QR Code publicados no Portal do cliente da DCAS. As duas páginas são registradas em `builtinPages`, aparecem no menu e podem ser editadas pelo Studio. Os links externos abrem em nova aba; o site não armazena credenciais nem realiza assinaturas.

### Registro de ponto: acesso e instalação

`registro-ponto.html` aparece no Portal do cliente e orienta a instalação do PWA já existente em `https://registro.dcasgroup.com.br/`. O site institucional não dispara a instalação de um PWA de outro domínio: os botões abrem o Registro e o usuário confirma a instalação no navegador de destino. Não há download de APK nem alteração no servidor do Registro.

### Mapa de atuação

O componente `worker/coverage.html` contém o mapa SVG e é incorporado por `scripts/build-cms.py`. As divisas de 27 UFs vêm da malha oficial IBGE simplificada, conforme `asset-provenance/brasil-ibge.json`. `public/assets/coverage-locations.json` define os estados de atuação e 90 bases informadas: 81 em 57 municípios de 7 estados e 9 com município pendente. As linhas são decorativas; pontos indicam localidades, sem endereços de bases. Atualize a lista somente com cidades confirmadas.

O servidor adapta a antiga seção `.coverage` nas páginas já salvas, preservando título e apresentação. Não grava essa adaptação no R2 até o usuário publicar pelo Studio. O componente permanece editável como parte da Home. O mapa usa arquivos locais e não depende de chamadas ao IBGE em tempo de execução.

A sigla FA significa Frango Assado. Os nomes originais estão em `data/operations-bases.tsv`, a classificação em `data/operations-bases.json` e as fontes em `data/location-sources.json`. O mapa oferece busca, filtro por grupo/UF e zoom nos agrupamentos. Bases pendentes continuam listadas sem ponto inventado. Gere os dados com `scripts/build-coverage-data.py` e verifique com `node scripts/check-coverage-data.mjs`.

## GitHub Pages
O workflow `.github/workflows/pages.yml` publica automaticamente a branch `main`. Execute `python3 scripts/build-cms.py` e `node scripts/build-github-pages.mjs` para gerar `.pages-dist`. A versão estática inclui navegação, imagens, mapa e Danilô com respostas guiadas locais; o link de configurações abre o DCAS Studio na hospedagem com backend. O Pages usa os modelos versionados em `public/`; alterações feitas no Studio ficam em R2 e precisam ser exportadas para o repositório antes de aparecerem no Pages. Não há chave de IA ou API administrativa no export.

## Administração e atendimento humano
`/admin` abre a central administrativa; `/studio` mantém o editor visual. Ambos e as APIs de configuração exigem uma das contas administradoras autorizadas e autenticadas. O painel permite cadastrar, pausar e remover até 20 atendentes de WhatsApp e mudar a mensagem de encaminhamento. Quando a base não encontra uma resposta (incluindo orientações de RH sem procedimento confirmado), o chat oferece os contatos ativos. O link abre o WhatsApp com a pergunta; o visitante confirma o envio. Não há disparo automático, fila de mensagens ou integração com WhatsApp Business API.
As configurações ficam em R2, com validação e proteção contra edições concorrentes. O export para Pages inclui os contatos padrão e tenta carregar a configuração atual do backend. Se o backend privado exigir login ou estiver indisponível, o Pages usa os contatos versionados: alterações no painel exigem exportação/publicação para refletir nesse fallback estático.

## Portal do colaborador
O menu abre `/portal-colaborador.html`, com assinatura digital/ZapSign, Gestão de Estoque, Facilities QR Code e Registro de ponto na mesma página. As instruções de instalação e assinatura foram preservadas. Os três endereços anteriores redirecionam para as seções do portal e saem da lista de páginas do Studio. As versões antigas salvas no R2 permanecem guardadas. O portal inteiro pode ser editado no Studio.

## Idiomas
As páginas públicas oferecem Português, English e Español pelas bandeiras 🇧🇷, 🇺🇸 e 🇪🇸 no cabeçalho. Português é o padrão; a preferência fica no navegador quando o visitante permite esse armazenamento, e os links internos mantêm `?lang=en` ou `?lang=es`. `public/i18n.js` traduz textos e rótulos de acessibilidade com o catálogo local revisado em `public/translations.json`, incluindo mensagens dinâmicas do mapa e respostas padrão da Danilô, sem enviar conteúdo a serviços de tradução. Perguntas comuns em inglês/espanhol usam a mesma base guiada. Entradas do visitante, nomes de empresas, localidades, URLs e identificadores dos formulários são preservados. Textos e respostas novos ou personalizados precisam de entradas no catálogo para ganhar tradução; o Studio administrativo permanece em português. Sistemas externos mantêm seus próprios idiomas.

## Aviso de privacidade
O aviso “Privacidade · LGPD” aparece no primeiro acesso, sem escolha anterior válida, e aponta à política publicada pela DCAS. Permite recusar ou autorizar a preferência de idioma; traduzir o site não depende dessa autorização. A decisão (`dcas-privacy-choice`, versão e data) fica no navegador por até 180 dias. `dcas-language` só é lido/salvo quando preferências são permitidas e é removido na recusa. O botão Privacidade permite rever a escolha. O aviso descreve o armazenamento implementado e não representa certificação de conformidade jurídica nem controle sobre sistemas externos.

## Mapa DCAS
O mapa de presença usa azul escuro, laranja e superfícies claras da identidade do site. Mostra 57 municípios como referências geográficas, os 7 estados informados, o total de 90 bases e o resumo por estado. O quadro informa 81 bases localizadas e 9 com município a confirmar. Foi corrigida a referência a `zoomTools` inexistente que interrompia o desenho; os controles atuais são criados antes de receber os eventos. Os dados originais e a malha do IBGE foram preservados.

## Interação no mapa
Os estados e os marcadores são acionáveis por clique, toque, Enter ou espaço. A seleção abre as cidades e unidades do estado; escolher uma cidade filtra as bases e aproxima a região. Agrupamentos de municípios ampliam o mapa. Há controles +/−, retorno ao Brasil e arraste quando ampliado. A lista de estados/cidades oferece uma alternativa aos alvos do SVG e as unidades sem município confirmado permanecem disponíveis em Localidades a confirmar. O desenho geográfico e os dados fornecidos não foram alterados.

### Seção compartilhada Plano em ação

As alterações de Vitor em `public/index.html`, `public/home.css` e `public/app.js` são publicadas no GitHub Pages. No Sites, uma Home salva no Studio pode substituir o HTML do repositório. O build extrai a seção `plano-em-acao` do HTML de origem e o Worker a inclui antes de `sobre` em Homes antigas que ainda não a têm, preservando os demais textos e imagens. Se a seção já existir ou tiver sido personalizada no Studio, ela é mantida sem duplicação. O HTML original salvo no R2 não é sobrescrito. O script da Home recebe versão de cache `actionplan3`.

### Dashboard interno da Danilô

No Studio, abra Danilô → Dashboard interno. O painel mostra os últimos 30 dias no horário de Brasília, consultas por assunto, itens sem resposta e a quantidade de respostas ativas/pausadas. Estatísticas ficam em `assistant/analytics/AAAA-MM-DD.json` no R2, com gravação condicional e repetição em caso de concorrência. Só são registrados assunto cadastrado, contagem diária e indicação de ausência de resposta; nenhuma mensagem, IP ou identificador de visitante é salvo. Saudação não conta como pergunta. Dados começam após a publicação desta versão, sem histórico retroativo. Testes feitos no Studio entram na contagem.

A consulta das métricas usa `/api/editor/danilo-analytics`, restrita às contas administradoras autorizadas. O chat público não mostra nem retorna contagem da base. O GitHub Pages é uma exportação estática e não envia métricas para a hospedagem privada do Studio; essa limitação aparece no painel.
