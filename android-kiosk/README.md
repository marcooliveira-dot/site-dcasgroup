# DCAS Quiosque — Android

Aplicativo nativo para Android 8.0 ou superior. Abre https://novosite.dcasgroup.com.br/ em um WebView de tela cheia. O conteúdo vem do servidor: alterações do site aparecem sem reinstalar o APK.

## Instalar e começar

1. Copie `DCAS-Quiosque-1.3.0.apk` para o tablet Android e abra o arquivo. Quando solicitado, autorize a instalação para o aplicativo usado para abrir esse arquivo.
2. Abra **DCAS Quiosque** e cadastre um PIN administrativo de **6 a 12 números**, repetindo-o para confirmar. Não existe PIN padrão.
3. Guarde esse PIN com a administração. Ele é local a cada aparelho e protege Admin, alteração do PIN e saída do aplicativo.
4. No menu Admin, escolha **Ativar quiosque**. O resultado depende da configuração do Android descrita abaixo.

O PIN é persistido como hash PBKDF2 com salt aleatório. O aplicativo não envia o PIN para o site. Tentativas incorretas repetidas geram espera progressiva. A recuperação de um PIN esquecido exige intervenção da equipe de TI; não há senha mestra.

## Tela cheia, fixação e quiosque dedicado

**Somente instalar o APK não bloqueia os botões físicos/do sistema.** O app mantém sua navegação em tela cheia e pede PIN para sair pelo menu Admin. Sem provisionamento, o Android oferece apenas fixação de tela, que pode ser encerrada pelos controles do sistema.

Para bloquear **Início, Recentes e acesso a outros aplicativos**, a equipe de TI deve configurar o aparelho como **dispositivo dedicado**, com este aplicativo como Device Owner, ou usar um MDM compatível com Android Enterprise. A implementação usa o Lock Task Mode oficial do Android.

Em um aparelho de teste elegível, sem contas/usuários adicionais e com depuração USB autorizada, a TI pode provisionar assim, usando Android Platform Tools:

```sh
adb install -r DCAS-Quiosque-1.3.0.apk
adb shell dpm set-device-owner com.dcasgroup.quiosque/.KioskAdminReceiver
adb shell am start -n com.dcasgroup.quiosque/.MainActivity
```

Depois, cadastre o PIN e use **Admin → Ativar quiosque**. O Android pode recusar o provisionamento em um aparelho já configurado; nesse caso, siga o processo de implantação corporativa da empresa. Este guia e o aplicativo não executam restauração de fábrica.

No modo dedicado, o app permite o próprio pacote e os aplicativos DCAS autorizados em Lock Task. A troca entre apps bloqueados exige Android 9 ou superior. O botão Início do Android retorna ao seletor do DCAS, mantendo Recentes bloqueado. O seletor de arquivos do sistema é permitido temporariamente durante um upload e retirado da lista ao retornar. Quando o Android entrega o evento de inicialização após o desbloqueio, o app pode voltar automaticamente se o quiosque estiver habilitado. Sair ou encerrar o quiosque pelo Admin desativa esse retorno automático até uma nova ativação.

**Admin → Encerrar modo quiosque** libera o modo travado. **Admin → Sair do aplicativo** encerra a tela do app. Isso não remove o gerenciamento Device Owner do aparelho; a retirada do gerenciamento é responsabilidade da TI/MDM.

Referências: [Lock Task Mode](https://developer.android.com/work/dpc/dedicated-devices/lock-task-mode), [dispositivos dedicados](https://developer.android.com/work/dpc/dedicated-devices/cookbook).

## Retornar ao site com o botão Início

Em aparelho comum, abra **Admin → Configurar tela inicial do tablet** e escolha **DCAS Quiosque** como app de início. Ao apertar Início, o Android abre o app DCAS em vez da tela de ícones. O Android ainda permite usar Recentes ou abrir outros aplicativos; não há promessa de retorno por tempo enquanto outro app estiver aberto. Para desfazer, use a mesma opção administrativa e selecione o launcher original.

Em aparelho provisionado como Device Owner, **Ativar quiosque** também registra o DCAS como tela inicial persistente, além de bloquear a navegação do sistema. **Encerrar modo quiosque**, pelo PIN, remove esse registro persistente. Não há alarmes ou serviços tentando abrir telas em segundo plano.

## Navegação e recursos

- Barra inferior: **Voltar**, **Início**, **Arquivos**, **Nova sessão** e **Admin**.
- O site DCAS, seus domínios corporativos, os sistemas em `dcas.pythonanywhere.com`, a ZapSign e a referência Audax abrem dentro do app via HTTPS. A lista está em `NavigationPolicy.java`.
- Links externos, WhatsApp via HTTPS, telefone e e-mail exigem autorização administrativa por PIN para abrir outro aplicativo. A autorização encerra o modo quiosque; reative-o ao retornar.
- PDFs dos destinos permitidos são baixados para a área de arquivos do aplicativo e abertos por um visualizador interno, sem depender de outro app.
- **Nova sessão** limpa cookies, dados locais do WebView, formulários, cache e PDFs baixados pelo app. Downloads registrados da sessão são cancelados/removidos. O histórico pode voltar a receber a página inicial após a navegação. O PIN administrativo é preservado.
- Uploads usam o seletor de documentos do Android. Câmera, microfone e localização só são solicitados ao Android quando uma página autorizada pede esses recursos, e podem ser negados pelo usuário.
- A tela fica ligada enquanto o app está aberto. Sem conexão, aparece uma tela para tentar novamente; não existe cópia offline completa do site.
- O app não ignora certificados inválidos, não aceita HTTP e não oferece ponte JavaScript para funções administrativas nativas.

O login e as permissões dos sistemas continuam sendo os do próprio site/ERP. O app não cria integração nova com holerites e não inclui contas, senhas ou tokens de servidor.

## Controle remoto pelo DCAS Studio

1. Publique o servidor Node e os arquivos do painel desta versão. Abra **DCAS Studio → Dispositivos** (`/admin/devices`) com seu login administrativo habitual.
2. Instale/atualize este APK no tablet, preservando os dados do app e a mesma assinatura.
3. No painel, clique **Vincular tablet** para gerar um código de uso único, válido por 10 minutos.
4. No tablet, abra **Admin** com o PIN local e escolha **Vincular ao DCAS Studio**. Informe o nome da unidade e o código.
5. O agente nativo de gerenciamento mantém um serviço com notificação visível e consulta o servidor a cada 15 segundos, inclusive durante o uso dos dois aplicativos DCAS. O painel considera offline após 90 segundos sem contato. Aparelho desligado, ausência de internet, parada do serviço pelo Android/usuário ou restrições de energia podem suspender as consultas. Não há garantia de disponibilidade contínua. O Admin permite pausar e retomar o monitoramento; revogar o vínculo no servidor também encerra o agente ao receber a resposta.

Comandos: recarregar o site, recriar a tela do aplicativo, mudar o endereço inicial para HTTPS de domínio corporativo DCAS, ativar quiosque, liberar a saída e solicitar reinício do tablet. Ativar/liberar o quiosque, solicitar reinício do tablet e abrir apps remotamente exigem Device Owner. Reiniciar o aplicativo ou o aparelho pode interromper um atendimento. Recarregar confirma a solicitação ao WebView, não o sucesso de carregamento de toda a página. Reiniciar o aparelho confirma a solicitação ao Android; confira a próxima conexão, pois o sistema pode recusar, por exemplo durante uma chamada.

Comandos expiram após 5 minutos. O app registra os IDs confirmados para evitar repetição durante reenvios; não há garantia de execução exatamente uma vez se o processo for interrompido entre a ação e a gravação do recibo. Os últimos 100 comandos por aparelho ficam disponíveis, com autor, horário e resultado. Não é um arquivo de auditoria permanente.

**Revogar vínculo** no painel invalida a credencial remota, mantendo o PIN e o quiosque locais. Ao voltar a se conectar, o app apaga a credencial revogada e permite novo pareamento. Não há compartilhamento de tela, leitura de arquivos pessoais, localização remota, instalação silenciosa de APK ou execução de comandos de shell. Recarregar/reiniciar a tela ou alterar o endereço interrompe o app em uso no dispositivo dedicado ao trazer o quiosque para frente; em Android comum, fica pendente até o usuário voltar ao quiosque. O código de pareamento e o token não são enviados para a página web. O destino do controle remoto é fixo: `https://novosite.dcasgroup.com.br`.

## QR Code e Ponto

Instale os dois APKs fornecidos pela empresa separadamente. Eles não foram alterados nem republicados nesta entrega. O botão **Apps** do quiosque lista o site, Dcas Code e Ponto DCAS. O painel mostra instalação, versão, habilitação e correspondência da assinatura. Botões remotos abrem os apps ou trazem o quiosque de volta em aparelhos dedicados.

Aplicativos identificados:

- `br.com.dcasfacilities.dcascode` — Dcas Code 2.0, build 08/12/2026, certificado SHA-256 `b68924636ac7e375e835070edefc6aaede515e990e79d187d2d6879d44739e03`.
- `br.com.dcasfacilities.ponto` — Ponto DCAS, versão 1, certificado SHA-256 `69fec32a62e1a681ea34c2f6e1f73b3e5fb504a4739bf054573a22b6924d656b`.

Os detalhes dos arquivos analisados estão em `companion-apps.json`. Os APKs contêm referências a `dcascode.dcasfacilities.com.br` e `ponto.dcasfacilities.com.br`, respectivamente. A página `registro.dcasgroup.com.br` foi identificada como Ponto PWA, mas o quiosque abre o APK de Ponto instalado, preservando o endereço definido nele.

Só entram no modo bloqueado as instalações com os pacotes e os certificados dos arquivos recebidos. Atualizações assinadas pela mesma chave continuam permitidas. Uma mudança de chave requer revisar a autorização no código do quiosque. O administrador do tablet continua responsável pela instalação e pelas permissões de câmera/localização desses apps.

O agente não consulta quais pessoas bateram ponto, conteúdo dos QR Codes, erros internos, tela em uso nem saúde interna dos outros processos. “Instalado” e “Online” não significam que o sistema de ponto registrou uma marcação com sucesso. Para essas métricas é necessária integração com os próprios sistemas. **Nova sessão** limpa apenas a sessão do WebView/PDFs do quiosque, sem apagar sessões ou dados dos dois APKs.

## Compilar

Requisitos: JDK 17, Android SDK Platform 35 e Android Build Tools 35.0.0. O projeto usa Java e APIs do Android, sem bibliotecas externas. O script compila os recursos com aapt2, o Java com javac, gera DEX com d8, alinha e assina com apksigner.

```sh
export JAVA_HOME="/caminho/para/jdk17"
export ANDROID_SDK_ROOT="/caminho/para/android-sdk"
export DCAS_KEYSTORE="/caminho/privado/dcas-kiosk-release.p12"
export DCAS_STORE_PASS_FILE="/caminho/privado/senha-da-chave"
./build.sh
```

A chave deve usar o alias `dcas-kiosk`. `ANDROID_JAR` e `BUILD_TOOLS_DIR` podem substituir os caminhos padrão. O APK sai em `build/DCAS-Quiosque-1.3.0.apk`. Mantenha a mesma chave para futuras atualizações; guarde a chave e sua senha fora do repositório e do ZIP de código-fonte. A chave da primeira versão foi gerada localmente, separada do projeto.

## Verificação desta entrega

- Compilação nativa concluída com Platform/Build Tools 35 e JDK 17.
- Testes de PIN (salt, hash, acerto, erro e entradas inválidas) e navegação (HTTPS, domínios e URLs maliciosas) executados no build.
- Assinatura APK v2/v3 e alinhamento ZIP verificados.
- Sem teste em tablet físico ou emulador nesta entrega. A análise dos dois APKs é estática; suas telas não foram executadas. A fixação, o provisionamento dedicado, câmera/localização, seletor de arquivos e downloads precisam ser validados no modelo de aparelho da empresa antes de uso operacional.
