# DCAS Group — site e painel administrativo

## Painel
Acesse `/admin` na versão hospedada. Acesso restrito à conta `marco.oliveira@dcasgroup.com` via identidade do ChatGPT Sites. O painel permite editar as duas páginas, textos, links, imagens, HTML, cards e seções. As mudanças publicadas são persistidas em R2; a versão anterior pode ser restaurada. Não há senha no código do navegador.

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
O widget é incluído automaticamente nas páginas públicas pelo Worker. Sem `OPENAI_API_KEY`, responde com busca por termos em uma base editorial de informações da DCAS (modo guia), com retorno para o comercial quando não há informação. A rota tem integração opcional com a Responses API, habilitada somente quando a chave estiver configurada como segredo do servidor; `OPENAI_MODEL` pode selecionar o modelo. A conversa não é persistida. A base está em `worker/index.js`; `worker/danilo.js` é a cópia de referência da implementação inicial. Mantenha a base do Worker atualizada quando serviços e informações mudarem.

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

### Visual WebGL2 da Danilô
`public/danilo-neon.js` registra o componente nativo `<danilo-neon density="33000" speed="0.6" background="#081e28">Conteúdo sobreposto</danilo-neon>`. Não utiliza biblioteca 3D. Os mesmos valores são propriedades JavaScript (`density`, `speed`, `background`); os filhos entram pelo slot. O retrato abstrato é formado por pontos e linhas, com ruído no shader para cor, rotação lenta e transformação periódica em cubo. Respeita movimento reduzido, pausa fora da tela e libera recursos ao desmontar. Há fallback visual quando WebGL2 não está disponível. O visual não altera o modo de respostas: a versão Pages permanece na base guiada da DCAS.
