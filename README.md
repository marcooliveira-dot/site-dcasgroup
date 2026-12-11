# DCAS Group — site e DCAS Studio

O código público usado pelo servidor e pelos builds fica em `public/`. O site principal está em https://novosite.dcasgroup.com.br/. O GitHub Pages é uma exportação estática; não executa o painel administrativo nem grava métricas.

## Estrutura

- `public/`: páginas, estilos, scripts e arquivos de mídia.
- `worker/index.js`: páginas do Studio, autorização, persistência, navegação e respostas da Danilô.
- `worker/analytics.js`: métricas agregadas de atendimento.
- `worker/knowledge-documents.json`: base editorial extraída dos documentos da DCAS.
- `worker/coverage.html` e `worker/clients.html`: componentes compartilhados do mapa e dos clientes.
- `server/aws-server.mjs`: servidor Node da AWS, login, armazenamento em disco e operações.
- `scripts/build-cms.py`: build do Worker para hospedagem Sites.
- `scripts/build-github-pages.mjs`: exportação pública estática a partir do mesmo Worker.
- `data/` e `asset-provenance/`: dados originais, fontes geográficas e origem dos arquivos visuais.

Não mantenha outra cópia das páginas na raiz. `dist/`, `.pages-dist/` e `.local-data/` são saídas locais e não devem ser versionadas. Mídias podem ser referenciadas por páginas salvas no Studio; uma busca apenas no Git não prova que uma imagem está sem uso.

## Verificação

Use Node 22 ou superior e Python 3, sem dependências adicionais:

```sh
python3 scripts/build-cms.py
node scripts/check-cms.mjs
node scripts/check-danilo-documents.mjs
node scripts/check-coverage-data.mjs
node scripts/build-github-pages.mjs
```

O primeiro build deve preceder a verificação documental e a exportação para Pages. Os testes cobrem acesso administrativo, publicação/restauração, conflitos de edição, encaminhamento humano, métricas, documentos, mapa e compatibilidade com páginas salvas.

## Hospedagem e publicação

### AWS — site principal

O serviço `dcas-site` executa `server/aws-server.mjs`. Ele lê `public/` e `worker/` diretamente, sem precisar do bundle em `dist/`. O conteúdo publicado pelo Studio fica no diretório configurado por `DATA_DIR`, separado do Git, e substitui os modelos versionados. Um deploy não deve apagar esses dados.

As variáveis principais são `HOST`, `PORT`, `PUBLIC_ORIGIN`, `DATA_DIR`, `SESSION_SECRET`, `ADMIN_USERS` e `DEPLOY_WEBHOOK_SECRET`. Credenciais e hashes devem ficar no ambiente do servidor, nunca no repositório. `/admin` abre a central, `/studio` o editor visual e `/ops` as operações autenticadas.

O workflow `.github/workflows/deploy-aws.yml` chama o webhook em cada push na `main`. Exige os secrets `AWS_DEPLOY_URL` e `AWS_DEPLOY_TOKEN`; este último deve corresponder ao `DEPLOY_WEBHOOK_SECRET` do servidor. Um retorno 403 significa que o deploy não foi autorizado; não equivale a uma atualização bem-sucedida.

### GitHub Pages

`.github/workflows/pages.yml` gera e publica `.pages-dist/` a partir da `main`. A Home usa o HTML versionado em `public/index.html`, recebendo os mesmos recursos compartilhados das outras páginas. Edições feitas apenas no Studio precisam ser exportadas para o Git para aparecerem no Pages.

A Danilô responde localmente com a base editorial padrão. Configurações personalizadas, métricas e administração dependem da hospedagem com backend. O destino de Studio usado na exportação é definido em `scripts/build-github-pages.mjs`.

### Hospedagem Sites

`.openai/hosting.json` mantém a identidade da hospedagem Sites e o binding R2 `BUCKET`. O build `dist/server/index.js` incorpora os arquivos públicos. Essa variante confia na identidade fornecida pela plataforma; não a exponha em um servidor que aceite cabeçalhos de identidade do visitante. Na AWS, a autenticação é feita pelo servidor Node antes do Worker.

## Studio e conteúdo salvo

As contas autorizadas na camada Worker são Marco, Vitor e André, conforme `ADMIN_EMAILS` em `worker/index.js`. Na AWS também é necessário ter credenciais válidas em `ADMIN_USERS`; na hospedagem Sites é necessário acesso pela plataforma.

O Studio permite criar páginas, editar textos, links, imagens, cards e HTML, publicar e restaurar a versão anterior. As gravações usam ETag para evitar sobrescrever outra edição. O servidor adapta componentes antigos ao servir as páginas e remove os recursos compartilhados antes de salvá-las, evitando scripts duplicados sem descartar conteúdo personalizado.

## Danilô e atendimento

Sem `OPENAI_API_KEY`, a Danilô usa respostas guiadas da base DCAS. A aba administrativa permite editar saudação, resposta padrão e até 100 respostas, com título, palavras-chave, link e estado ativo/pausado. IA generativa é opcional e depende de chave no servidor; `OPENAI_MODEL` seleciona o modelo.

A base documental incorpora 32 respostas dos documentos BASE DE CONHECIMENTO, ESTRUTURA DE SETORES e Organograma completo, com referências de página. Os responsáveis por gerência administrativa, liderança de DP, desligamento e ponto permanecem pendentes conforme orientação do proprietário. Exemplos de vagas, cálculos ou cadastros nos documentos não são integrações ativas.

Quando não há resposta, o chat oferece os atendentes ativos de WhatsApp cadastrados no painel. O visitante confirma o envio no WhatsApp. Não há envio automático, fila de mensagens ou integração com WhatsApp Business API.

O dashboard interno mostra os últimos 30 dias no horário de Brasília. Registra assunto cadastrado, contagem diária e ausência de resposta; não grava o texto da pergunta, IP ou identificador de visitante. Saudações não contam como perguntas. Testes do Studio entram na contagem; conversas locais do GitHub Pages não entram.

## Recursos públicos

- **Portal do colaborador:** reúne ZapSign, Gestão de Estoque, Facilities QR Code e Registro de ponto. Os três endereços antigos redirecionam para as seções correspondentes. A instalação do PWA ocorre no domínio do Registro, confirmada pelo visitante.
- **Mapa:** usa malha IBGE local, seleção de estados/cidades, listas acessíveis, zoom e arraste. Dados de origem ficam em `data/`; gere com `scripts/build-coverage-data.py`. Unidades sem cidade confirmada permanecem listadas sem marcador inventado. FA significa Frango Assado.
- **Idiomas:** português, inglês e espanhol via catálogo local `public/translations.json`. Conteúdo personalizado novo precisa de tradução no catálogo. Sistemas externos mantêm seus idiomas.
- **Privacidade:** aviso no primeiro acesso, decisão local com validade de 180 dias e botão para rever a escolha. A preferência de idioma só é persistida quando permitida.
- **Formulários:** orçamento e candidatura preparam e-mail; o visitante anexa arquivos e conclui o envio no aplicativo de e-mail.

A Danilô ainda não consulta dados individuais do ERP nem entrega holerites. Essa integração depende de autenticação e autorização no sistema de origem.

## Decoração sazonal

`public/holiday.js` e `public/holiday.css` exibem luzes e uma placa HOHOHO no cabeçalho, além de neve leve durante dezembro e até 6 de janeiro. A Danilô usa `public/assets/danilo-natal.png` no mesmo período, retornando à roupa habitual depois. Não usam armazenamento nem chamadas externas; a neve é ocultada com preferência por menos movimento e pausada quando a página fica em segundo plano. Fora desse período não inserem a decoração.

## Produtos e copo medidor

`/produtos.html` é uma página editável do Studio e aparece como Produtos no menu. `/produtos-epi.html` redireciona para ela. O copo e o balde interativos do HTML fornecido estão em `public/copo-medidor.html` e `public/copo-medidor.js`, em um iframe isolado que permite scripts e o download do plano. O redimensionamento troca apenas a altura, validando a janela de origem.

As seis imagens e o PDF embutidos foram extraídos para `public/assets/produtos/`. As proporções originais do plano DCAS × FA foram preservadas: hipoclorito 1 parte de produto para 20 de água, desinfetante 1 para 5 na manutenção e multiuso 50 mL para 16 L de água. Limpa-vidros, detergente neutro e álcool 70° aparecem como prontos para uso nesse material. A calculadora limita o rendimento a 4 L e arredonda para baixo em mL inteiros, informando o rendimento efetivo. Limpeza pesada fica desabilitada por não ter dose própria no plano enviado. Desinfecção bactericida do Butterfly é distinguida da manutenção, com link para a orientação oficial. As medidas não devem ser reaproveitadas para produtos ou concentrações diferentes.


## Tablets e controle remoto

`android-kiosk/` contém o aplicativo Android DCAS Quiosque, com PIN local, WebView e agente de controle remoto. Consulte o guia da pasta para compilação, assinatura e provisionamento Device Owner. O painel autenticado fica em `/admin/devices`, ligado à central do Studio. Exige o servidor Node da AWS; GitHub Pages e o Worker isolado não executam esta API.

`server/device-control.mjs` persiste os vínculos em `DATA_DIR/device-control/devices.json`, com gravação atômica e permissões restritas. O servidor guarda apenas hashes dos tokens e códigos. Faça backup desse diretório junto aos demais dados. Esta implementação pressupõe uma instância do processo Node e disco persistente; múltiplas réplicas exigem banco compartilhado e coordenação das gravações.

A API usa a sessão administrativa já existente, valida origem e cabeçalho próprio nas alterações do painel e exige uma credencial independente por aparelho nas consultas. O pareamento usa código aleatório de uso único com 10 minutos de validade e limite de tentativas por IP. Comandos possuem autor, confirmação e validade de 5 minutos. Não há execução de shell, controle de tela ou implantação de APK remotamente. A versão 1.3 adiciona inventário restrito ao Dcas Code e Ponto DCAS, abertura remota desses apps e retorno ao quiosque. Um serviço nativo com notificação mantém a conexão durante a troca entre os apps, sujeito às restrições de energia e funcionamento do Android. Pacotes e certificados dos APKs autorizados são verificados no tablet; o backend limita os comandos a esses dois destinos.

Validação: `node scripts/check-device-control.mjs`. Inclui pareamento, autenticação, CSRF, confirmação, reenvio, expiração, persistência e revogação. O app deve ser validado no modelo de tablet da empresa; compilar o APK não substitui o teste físico de quiosque e de reinício.


## Edição visual das imagens

No Studio, selecione Home e abra a aba Imagens. O inspetor permite trocar o arquivo/endereço, ajustar largura em pixels ou porcentagem, altura em pixels ou porcentagem da tela, proporção, recorte, enquadramento e formato retangular, arredondado ou circular. Os ajustes são aplicados na prévia e entram no site ao publicar. Medidas em pixels respeitam a largura disponível; confira a prévia de celular. “Restaurar tamanho e formato do layout” remove os ajustes inline desses atributos, permitindo recuperar as regras do layout via CSS; a ação pode ser desfeita.

`public/admin-images.js` valida os limites das medidas e só altera campos editados, preservando o enquadramento original quando se troca apenas a foto ou a descrição. Fotos do carrossel selecionadas na aba Imagens ficam visíveis na prévia para facilitar o ajuste; esse destaque não é publicado. A edição modifica a exibição, sem converter ou recortar permanentemente o arquivo enviado.


## Arrastar e redimensionar no Studio

Selecione um elemento na prévia e ative **Arraste com o mouse** no inspetor. Arraste o elemento ou a alça “Arrastar” para reposicionar; a alça ↘ muda o tamanho. Há campos de deslocamento, largura e altura, opção de proporção, restauração e ajuste fino com Alt + setas (Shift acelera). Uma operação de arraste cria uma etapa de Desfazer. Cópias recebem identificadores independentes.

O editor mantém configurações separadas para computador, tablet e celular. Ao publicar, `public/admin-layout.js` gera CSS por faixa (acima de 1000 px, de 601 a 1000 px, até 600 px). As posições são adaptadas à largura da tela usando vw, preservando os transforms usados nas animações. O elemento continua no fluxo original: a movimentação visual não reorganiza automaticamente os blocos ao redor; sobreposição e recorte por contêineres devem ser conferidos na prévia. A alça de proporção preserva a razão do elemento; a altura final de blocos com texto também depende do conteúdo.

Somente os atributos de layout e o CSS necessário são publicados. Alças, estilos de seleção e o perfil forçado da prévia são removidos na serialização. A movimentação afeta a página em edição e só aparece para os visitantes após publicar.


## Home salva e atualizações visuais do GitHub

A Home publicada pelo Studio continua como fonte dos textos, uploads e ajustes de layout. Ao servir a página ou abrir o editor, `upgradeHomePresentation` aplica as atualizações compartilhadas: fundo `layout-polish.css`, versão atual dos scripts/estilos, logos transparentes correspondentes aos arquivos conhecidos e remoção de cards marcados como cópias automáticas. Logos enviados em `/media/`, atributos de estilo e cards criados manualmente são preservados. A mesclagem é idempotente e não regrava a cópia salva durante a leitura; ao publicar pelo Studio, a versão mesclada é persistida normalmente.

Isso não é uma mesclagem automática de qualquer mudança de HTML: novas alterações estruturais do GitHub precisam de uma migração explícita quando afetarem páginas já salvas. Testes em `scripts/check-cms.mjs` verificam preservação, republicação, cache e ausência de duplicações.
