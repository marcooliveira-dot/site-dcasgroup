package com.dcasgroup.quiosque;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.admin.DevicePolicyManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.SslErrorHandler;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.HashSet;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int PICK_FILE=101, LOCATION=102, MEDIA=103;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final ExecutorService crypto=Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;
    private RemoteControl remote;
    private static java.lang.ref.WeakReference<MainActivity> current=new java.lang.ref.WeakReference<>(null);
    static MainActivity visible(){return current.get();}
    private WebView web; private FrameLayout content; private ProgressBar progress; private LinearLayout errorPanel;
    private ValueCallback<Uri[]> fileCallback;
    private GeolocationPermissions.Callback locationCallback; private String locationOrigin;
    private PermissionRequest mediaRequest;
    private boolean mainError, busyPin, receiverRegistered;
    

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs=getSharedPreferences("admin",MODE_PRIVATE);
        remote=new RemoteControl(prefs,new RemoteControl.Host(){
            public org.json.JSONObject status(){return new org.json.JSONObject();}
            public String execute(org.json.JSONObject command)throws Exception{throw new Exception("Use o agente nativo.");}
            public void notice(String text){toast(text);if(remote.linked()){prefs.edit().putBoolean("remoteEnabled",true).apply();startAgent();}}
        });
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        LinearLayout layout=new LinearLayout(this); layout.setOrientation(LinearLayout.VERTICAL); layout.setBackgroundColor(Color.rgb(18,52,73));
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal); progress.setMax(100); layout.addView(progress,new LinearLayout.LayoutParams(-1,dp(3)));
        content=new FrameLayout(this); web=new WebView(this); content.addView(web,new FrameLayout.LayoutParams(-1,-1)); layout.addView(content,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout bar=new LinearLayout(this); bar.setPadding(dp(4),0,dp(4),0);
        addControl(bar,"Voltar",()->goBack()); addControl(bar,"Início",()->web.loadUrl(homeUrl()));
        addControl(bar,"Apps",this::showApps); addControl(bar,"Arquivos",this::showFiles); addControl(bar,"Nova sessão",this::confirmNewSession); addControl(bar,"Admin",()->requirePin(this::adminMenu));
        layout.addView(bar,new LinearLayout.LayoutParams(-1,dp(50))); setContentView(layout);
        configureWeb(); immersive(); registerDownloads();
        web.loadUrl(homeUrl());
        if (!prefs.contains("pin")) handler.post(()->setPin(true));
    }
    private int dp(int value) { return Math.round(value*getResources().getDisplayMetrics().density); }
    private void addControl(LinearLayout bar,String text,Runnable action) {
        Button button=new Button(this); button.setText(text); button.setTextSize(11); button.setAllCaps(false); button.setMinWidth(0); button.setMinimumWidth(0); button.setPadding(0,0,0,0); button.setTextColor(Color.WHITE); button.setBackgroundColor(Color.TRANSPARENT);
        button.setOnClickListener(v->action.run()); bar.addView(button,new LinearLayout.LayoutParams(0,-1,1));
    }
    private void configureWeb() {
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings settings=web.getSettings(); settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(true); settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true); settings.setSaveFormData(false); settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false); settings.setMediaPlaybackRequiresUserGesture(true); settings.setGeolocationEnabled(true);
        CookieManager.getInstance().setAcceptCookie(true); CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                return request.isForMainFrame() && route(request.getUrl().toString());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url) { return route(url); }
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon) {
                mainError=false; progress.setVisibility(View.VISIBLE); if(errorPanel!=null)errorPanel.setVisibility(View.GONE);
            }
            @Override public void onPageFinished(WebView view,String url) {
                progress.setVisibility(View.GONE); CookieManager.getInstance().flush(); if(!mainError && errorPanel!=null)errorPanel.setVisibility(View.GONE);
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {
                if(request.isForMainFrame())showError("Sem conexão com o site. Confira o Wi-Fi e tente novamente.");
            }
            @Override public void onReceivedHttpError(WebView view,WebResourceRequest request,WebResourceResponse response) {
                if(request.isForMainFrame())showError("Página indisponível ("+response.getStatusCode()+"). Tente novamente.");
            }
            @Override public void onReceivedSslError(WebView view,SslErrorHandler callback,SslError error) {
                callback.cancel(); showError("Não foi possível confirmar a conexão segura com o site.");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view,int value) { progress.setProgress(value); }
            @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean userGesture,Message result) {
                if(!userGesture)return false;
                WebView popup=new WebView(MainActivity.this);
                popup.setWebViewClient(new WebViewClient() {
                    @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon) {
                        if("about:blank".equals(url))return;
                        if(!route(url))web.loadUrl(url); handler.post(v::destroy);
                    }
                });
                ((WebView.WebViewTransport)result.obj).setWebView(popup); result.sendToTarget(); return true;
            }
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if(fileCallback!=null)fileCallback.onReceiveValue(null);
                fileCallback=callback;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT); pick.addCategory(Intent.CATEGORY_OPENABLE); pick.setType("*/*");
                String[] accepts=params.getAcceptTypes();
                if(accepts.length>0 && accepts[0]!=null && !accepts[0].isEmpty())pick.putExtra(Intent.EXTRA_MIME_TYPES,accepts);
                pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try { allowSystemFilePicker(pick); startActivityForResult(pick,PICK_FILE); } catch(Exception e) { restoreKioskPackages();callback.onReceiveValue(null); fileCallback=null; toast("Não há seletor de arquivos disponível."); }
                return true;
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback callback) {
                if(!NavigationPolicy.allowed(origin)){callback.invoke(origin,false,false);return;}
                if(checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED){callback.invoke(origin,true,false);return;}
                if(locationCallback!=null)locationCallback.invoke(locationOrigin,false,false);
                locationOrigin=origin;locationCallback=callback;requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION);
            }
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(()->{
                    if(!NavigationPolicy.allowed(request.getOrigin().toString()) || mediaRequest!=null){request.deny();return;}
                    List<String> permissions=new ArrayList<>();
                    for(String resource:request.getResources()){
                        if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource))permissions.add(Manifest.permission.CAMERA);
                        if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource))permissions.add(Manifest.permission.RECORD_AUDIO);
                    }
                    if(permissions.isEmpty()){request.deny();return;}mediaRequest=request;
                    requestPermissions(permissions.toArray(new String[0]),MEDIA);
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) { if(mediaRequest==request)mediaRequest=null; }
        });
        web.setDownloadListener((url,agent,disposition,mime,length)->downloadPdf(url,agent,disposition));
    }
    private boolean route(String url) {
        if(NavigationPolicy.allowed(url)) {
            String path=Uri.parse(url).getPath();
            if(path!=null && path.toLowerCase(Locale.ROOT).endsWith(".pdf")){downloadPdf(url,web.getSettings().getUserAgentString(),null);return true;}
            return false;
        }
        if(NavigationPolicy.communication(url)) {
            new AlertDialog.Builder(this).setTitle("Link externo")
                .setMessage("Este destino abre fora do quiosque. A administração deve autorizar a saída com o PIN.")
                .setNegativeButton("Continuar no site",null).setPositiveButton("Autorizar",(d,w)->requirePin(()->{
                    stopKiosk(); try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));}catch(Exception e){toast("Nenhum aplicativo disponível para esse link.");}
                })).show();
        } else toast("Este tipo de link não está disponível no quiosque.");
        return true;
    }
    private void showError(String message) {
        mainError=true;progress.setVisibility(View.GONE);
        if(errorPanel!=null)content.removeView(errorPanel);
        errorPanel=new LinearLayout(this);errorPanel.setOrientation(1);errorPanel.setGravity(Gravity.CENTER);errorPanel.setPadding(dp(28),dp(24),dp(28),dp(24));errorPanel.setBackgroundColor(Color.rgb(237,245,251));
        TextView title=new TextView(this);title.setText("DCAS Quiosque");title.setTextSize(25);title.setTextColor(Color.rgb(18,52,73));errorPanel.addView(title);
        TextView body=new TextView(this);body.setText(message);body.setTextSize(17);body.setPadding(0,dp(20),0,dp(20));body.setGravity(Gravity.CENTER);errorPanel.addView(body);
        Button retry=new Button(this);retry.setText("Tentar novamente");retry.setOnClickListener(v->web.reload());errorPanel.addView(retry);
        Button home=new Button(this);home.setText("Abrir início");home.setOnClickListener(v->web.loadUrl(homeUrl()));errorPanel.addView(home);
        content.addView(errorPanel,new FrameLayout.LayoutParams(-1,-1));
    }
    private void goBack() {
        if(web.canGoBack())web.goBack();else toast("Para sair do aplicativo, use Admin e informe o PIN.");
    }
    @Override public void onBackPressed(){goBack();}
    private EditText pinInput(String hint) {
        EditText input=new EditText(this); input.setHint(hint); input.setInputType(InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD);input.setSingleLine(true);input.setSaveEnabled(false);return input;
    }
    private LinearLayout fields(){LinearLayout view=new LinearLayout(this);view.setOrientation(1);view.setPadding(dp(24),dp(8),dp(24),0);return view;}
    private void setPin(boolean first) {
        LinearLayout view=fields(); EditText pin=pinInput("PIN de 6 a 12 números"),again=pinInput("Confirme o PIN");view.addView(pin);view.addView(again);
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle(first?"Configure o PIN da administração":"Alterar PIN")
            .setMessage("O PIN protege a saída e as configurações deste aparelho. Guarde-o com a administração da DCAS.")
            .setView(view).setPositiveButton("Salvar PIN",null).create();
        dialog.setCancelable(!first);dialog.show();dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String value=pin.getText().toString();
            if(!PinCodec.valid(value)){pin.setError("Use de 6 a 12 números.");return;}
            if(!value.equals(again.getText().toString())){again.setError("Os PINs precisam ser iguais.");return;}
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
            crypto.execute(()->{try{String encoded=PinCodec.encode(value);handler.post(()->{
                if(isFinishing())return;prefs.edit().putString("pin",encoded).putInt("failures",0).putLong("blockedUntil",0).apply();dialog.dismiss();toast("PIN configurado.");if(first)adminMenu();
            });}catch(Exception e){handler.post(()->{dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);pin.setError("Não foi possível salvar o PIN.");});}});
        });
    }
    private void requirePin(Runnable success) {
        if(!prefs.contains("pin")){setPin(true);return;}
        long remaining=prefs.getLong("blockedUntil",0)-System.currentTimeMillis();
        if(remaining>0){toast("Aguarde "+((remaining+999)/1000)+" segundos para tentar o PIN novamente.");return;}
        EditText input=pinInput("PIN da administração"); LinearLayout view=fields();view.addView(input);
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Administração DCAS").setView(view).setNegativeButton("Cancelar",null).setPositiveButton("Entrar",null).create();
        dialog.show();dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            if(busyPin)return;busyPin=true;dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
            String value=input.getText().toString(),stored=prefs.getString("pin","");
            crypto.execute(()->{boolean valid=PinCodec.verify(value,stored);handler.post(()->{
                busyPin=false;if(isFinishing())return;
                if(valid){prefs.edit().putInt("failures",0).putLong("blockedUntil",0).apply();dialog.dismiss();success.run();}
                else{
                    int failures=prefs.getInt("failures",0)+1;
                    long delay=failures>=5?Math.min(300000L,30000L*(1L<<Math.min(4,failures-5))):0;
                    prefs.edit().putInt("failures",failures).putLong("blockedUntil",System.currentTimeMillis()+delay).apply();
                    if(delay>0){dialog.dismiss();toast("PIN incorreto. Aguarde "+delay/1000+" segundos.");}
                    else{input.setText("");input.setError("PIN incorreto.");dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);}
                }
            });});
        });
    }
    private void allowSystemFilePicker(Intent intent) {
        if(!policy().isDeviceOwnerApp(getPackageName()))return;
        android.content.pm.ResolveInfo resolved=getPackageManager().resolveActivity(intent,PackageManager.MATCH_DEFAULT_ONLY);
        if(resolved==null)throw new IllegalStateException("No file picker");
        int flags=resolved.activityInfo.applicationInfo.flags;
        if((flags & (android.content.pm.ApplicationInfo.FLAG_SYSTEM|android.content.pm.ApplicationInfo.FLAG_UPDATED_SYSTEM_APP))==0)throw new SecurityException("System file picker required");
        policy().setLockTaskPackages(new ComponentName(this,KioskAdminReceiver.class),CompanionApps.packages(this,resolved.activityInfo.packageName));
    }
    private void restoreKioskPackages(){if(policy().isDeviceOwnerApp(getPackageName()))policy().setLockTaskPackages(new ComponentName(this,KioskAdminReceiver.class),CompanionApps.packages(this,null));}
    private DevicePolicyManager policy(){return (DevicePolicyManager)getSystemService(DEVICE_POLICY_SERVICE);}
    private void adminMenu() {
        boolean managed=policy().isDeviceOwnerApp(getPackageName());
        String[] choices={"Ativar quiosque", "Encerrar modo quiosque", "Recarregar site", "Alterar PIN", "Configurações do Android", "Sair do aplicativo", "Configurar tela inicial do tablet", "Vincular ao DCAS Studio", prefs.getBoolean("remoteEnabled",true)?"Pausar monitoramento remoto":"Retomar monitoramento remoto"};
        new AlertDialog.Builder(this).setTitle(managed?"DCAS · dispositivo dedicado":"DCAS · tela cheia / fixação")
            .setItems(choices,(d,index)->{
                switch(index){
                    case 0:activateKiosk();break;
                    case 1:stopKiosk();toast("Modo quiosque encerrado pela administração.");break;
                    case 2:web.reload();break;
                    case 3:setPin(false);break;
                    case 4:stopKiosk();startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS));break;
                    case 5:stopKiosk();finishAndRemoveTask();break;
                    case 6:configureHome();break;
                    case 7:pairRemote();break;
                    case 8:boolean enable=!prefs.getBoolean("remoteEnabled",true);prefs.edit().putBoolean("remoteEnabled",enable).apply();if(enable)startAgent();else stopService(new Intent(this,DeviceAgentService.class));toast(enable?"Monitoramento retomado.":"Monitoramento pausado neste aparelho.");break;
                }
            }).setNegativeButton("Voltar ao site",null).show();
    }
    private String homeUrl(){return prefs.getString("homeUrl",NavigationPolicy.HOME);}
    private void pairRemote(){
        if(remote.linked()){toast("Este tablet já está vinculado. Para vincular novamente, revogue o vínculo no Studio.");return;}
        LinearLayout fields=new LinearLayout(this);fields.setOrientation(LinearLayout.VERTICAL);fields.setPadding(dp(24),dp(8),dp(24),0);
        EditText name=new EditText(this);name.setHint("Nome do tablet / unidade");name.setSingleLine(true);name.setText(Build.MODEL);
        EditText code=new EditText(this);code.setHint("Código temporário do Studio");code.setSingleLine(true);fields.addView(name);fields.addView(code);
        new AlertDialog.Builder(this).setTitle("Vincular ao DCAS Studio").setMessage("O administrador poderá consultar instalação e versão dos apps DCAS, abrir os apps no modo dedicado e controlar o quiosque. O monitoramento mantém uma notificação no Android. Gere o código em DCAS Studio → Dispositivos.").setView(fields).setNegativeButton("Cancelar",null).setPositiveButton("Vincular",(d,w)->{
            String value=code.getText().toString().replaceAll("[\\s-]", "");
            if(!value.matches("[a-fA-F0-9]{12}")){toast("Digite o código de 12 caracteres exibido no Studio.");return;}
            remote.enroll(value,name.getText().toString().trim());
        }).show();
    }
    private void startAgent(){
        if(!prefs.contains("remoteToken")||!prefs.getBoolean("remoteEnabled",true))return;
        if(Build.VERSION.SDK_INT>=33&&!prefs.getBoolean("notificationAsked",false)&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){prefs.edit().putBoolean("notificationAsked",true).apply();requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},104);}
        try{startForegroundService(new Intent(this,DeviceAgentService.class));}catch(Exception e){toast("O Android não permitiu iniciar o monitoramento. Abra o app e tente novamente pelo Admin.");}
    }
    void consumeRemotePageAction(){
        String action=prefs.getString("remotePageAction","");if(action.isEmpty())return;prefs.edit().remove("remotePageAction").commit();
        if("restart".equals(action))handler.postDelayed(()->recreate(),700);
        else if("set_url".equals(action))web.loadUrl(homeUrl());else if("reload".equals(action))web.reload();
    }
    private void showApps(){
        try{
            org.json.JSONArray inventory=CompanionApps.inventory(this);String[] labels=new String[3];labels[0]="Site DCAS";
            for(int i=0;i<2;i++){org.json.JSONObject app=inventory.getJSONObject(i);labels[i+1]=app.getString("name")+(!app.getBoolean("installed")?" · não instalado":!app.getBoolean("trusted")?" · assinatura diferente":!app.getBoolean("enabled")?" · desativado":" · v"+app.getString("version"));}
            new AlertDialog.Builder(this).setTitle("Aplicativos DCAS").setItems(labels,(d,index)->{if(index==0){web.loadUrl(homeUrl());return;}try{CompanionApps.open(this,index==1?CompanionApps.CODE:CompanionApps.PONTO);}catch(Exception e){toast(e.getMessage());}}).setNegativeButton("Voltar",null).show();
        }catch(Exception e){toast("Não foi possível consultar os aplicativos instalados.");}
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);if(intent.hasCategory(Intent.CATEGORY_HOME))handler.post(()->showApps());}
    private void activateKiosk() {
        if(policy().isDeviceOwnerApp(getPackageName())) {
            CompanionApps.configure(this);
            prefs.edit().putBoolean("kiosk",true).apply(); startLockTask(); immersive(); toast("Quiosque dedicado ativado.");
        } else {
            new AlertDialog.Builder(this).setTitle("Fixar o aplicativo")
                .setMessage("Este aparelho ainda não é um dispositivo dedicado. O Android pode pedir confirmação para fixar a tela e permite sair com os controles do sistema. Para bloquear Início e Recentes, a equipe de TI deve provisionar o modo dedicado descrito no guia.")
                .setNegativeButton("Agora não",null).setPositiveButton("Fixar tela",(d,w)->{try{startLockTask();prefs.edit().putBoolean("kiosk",true).apply();}catch(Exception e){toast("A fixação não está disponível neste aparelho.");}}).show();
        }
    }
    private void stopKiosk(){
        prefs.edit().putBoolean("kiosk",false).apply();
        try{stopLockTask();}catch(Exception ignored){}
        if(policy().isDeviceOwnerApp(getPackageName())){
            policy().setLockTaskPackages(new ComponentName(this,KioskAdminReceiver.class),new String[0]);
            policy().clearPackagePersistentPreferredActivities(new ComponentName(this,KioskAdminReceiver.class),getPackageName());
        }
    }
    private void configureHome(){
        if(policy().isDeviceOwnerApp(getPackageName())){activateKiosk();return;}
        new AlertDialog.Builder(this).setTitle("Usar como tela inicial")
            .setMessage("Selecione DCAS Quiosque como aplicativo de início. Ao apertar Início, o Android abrirá o site. Isso não impede o uso de Recentes nem força retorno a partir de outros apps. Para bloquear a saída, é necessário o modo dedicado. Para desfazer, entre em Admin com seu PIN e selecione outro aplicativo de início nesta mesma configuração.")
            .setNegativeButton("Cancelar",null).setPositiveButton("Abrir configuração",(d,w)->{
                stopKiosk();
                try{startActivity(new Intent(android.provider.Settings.ACTION_HOME_SETTINGS));}
                catch(Exception e){toast("Use Configurações → Aplicativos padrão → App de início.");}
            }).show();
    }
    private void confirmNewSession() {
        new AlertDialog.Builder(this).setTitle("Encerrar atendimento?").setMessage("A sessão dos sistemas será limpa neste aparelho. Os PDFs baixados pelo app também serão removidos.")
            .setNegativeButton("Cancelar",null).setPositiveButton("Nova sessão",(d,w)->{
                web.stopLoading();Set<String> pending=prefs.getStringSet("downloads",new HashSet<>());DownloadManager manager=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);for(String id:pending)try{manager.remove(Long.parseLong(id));}catch(Exception ignored){}prefs.edit().remove("downloads").apply();WebStorage.getInstance().deleteAllData();web.clearFormData();web.clearCache(true);
                File[] files=downloadsFolder().listFiles();if(files!=null)for(File file:files)if(file.isFile())file.delete();
                CookieManager.getInstance().removeAllCookies(ok->{CookieManager.getInstance().flush();web.clearHistory();web.loadUrl(homeUrl());});
            }).show();
    }
    private File downloadsFolder(){File folder=getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);if(folder==null)folder=new File(getFilesDir(),"downloads");folder.mkdirs();return folder;}
    private void downloadPdf(String url,String agent,String disposition) {
        if(!NavigationPolicy.allowed(url)){toast("Download permitido apenas nos destinos autorizados.");return;}
        String guessed=URLUtil.guessFileName(url,disposition,"application/pdf");
        String name=guessed.replaceAll("[^a-zA-Z0-9._-]","_");if(!name.toLowerCase(Locale.ROOT).endsWith(".pdf"))name+=".pdf";
        name=System.currentTimeMillis()+"-"+name;
        try {
            DownloadManager.Request request=new DownloadManager.Request(Uri.parse(url));request.setTitle("PDF DCAS");request.setDescription("Documento do site DCAS");request.setMimeType("application/pdf");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(this,Environment.DIRECTORY_DOWNLOADS,name);
            String cookies=CookieManager.getInstance().getCookie(url);if(cookies!=null)request.addRequestHeader("Cookie",cookies);
            if(agent!=null)request.addRequestHeader("User-Agent",agent);
            long downloadId=((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(request);Set<String> ids=new HashSet<>(prefs.getStringSet("downloads",new HashSet<>()));ids.add(Long.toString(downloadId));prefs.edit().putStringSet("downloads",ids).apply();toast("Baixando PDF. Use Arquivos para abrir.");
        } catch(Exception e){toast("Não foi possível baixar o documento. Tente novamente.");}
    }
    private final BroadcastReceiver downloadsReceiver=new BroadcastReceiver(){@Override public void onReceive(Context c,Intent i){toast("Consulte o documento em Arquivos.");}};
    private void registerDownloads(){
        IntentFilter filter=new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(downloadsReceiver,filter,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(downloadsReceiver,filter);receiverRegistered=true;
    }
    private void showFiles() {
        File[] candidates=downloadsFolder().listFiles(file->file.isFile()&&file.getName().endsWith(".pdf"));
        if(candidates==null||candidates.length==0){toast("Nenhum PDF baixado nesta sessão.");return;}
        Arrays.sort(candidates,(a,b)->Long.compare(b.lastModified(),a.lastModified()));
        String[] names=new String[candidates.length];for(int i=0;i<names.length;i++)names[i]=candidates[i].getName().replaceFirst("^[0-9]+-","");
        new AlertDialog.Builder(this).setTitle("Documentos desta sessão").setItems(names,(d,index)->startActivity(new Intent(this,PdfActivity.class).putExtra("name",candidates[index].getName()))).setNegativeButton("Fechar",null).show();
    }
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==PICK_FILE&&fileCallback!=null){restoreKioskPackages();fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));fileCallback=null;}
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code==LOCATION&&locationCallback!=null){boolean granted=checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;locationCallback.invoke(locationOrigin,granted,false);locationCallback=null;}
        if(code==MEDIA&&mediaRequest!=null){
            List<String> resources=new ArrayList<>();for(String resource:mediaRequest.getResources()){
                if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)&&checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)resources.add(resource);
                if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)&&checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)resources.add(resource);
            }
            if(resources.isEmpty())mediaRequest.deny();else mediaRequest.grant(resources.toArray(new String[0]));mediaRequest=null;
        }
    }
    private void immersive(){if(prefs!=null&&prefs.getBoolean("kiosk",false)&&CompanionApps.managed(this)&&Build.VERSION.SDK_INT>=28){getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);return;}getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);}
    @Override protected void onResume(){super.onResume();current=new java.lang.ref.WeakReference<>(this);startAgent();consumeRemotePageAction();if(web!=null)web.onResume();immersive();if(prefs!=null&&prefs.contains("pin")&&prefs.getBoolean("kiosk",false)&&policy().isLockTaskPermitted(getPackageName()))try{startLockTask();}catch(Exception ignored){}}
    @Override protected void onPause(){if(current.get()==this)current.clear();if(web!=null)web.onPause();super.onPause();}
    @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)immersive();}
    @Override protected void onDestroy(){if(remote!=null)remote.close();if(fileCallback!=null)fileCallback.onReceiveValue(null);if(mediaRequest!=null)mediaRequest.deny();if(locationCallback!=null)locationCallback.invoke(locationOrigin,false,false);if(receiverRegistered)unregisterReceiver(downloadsReceiver);crypto.shutdown();if(web!=null){web.stopLoading();web.destroy();}super.onDestroy();}
    private void toast(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
}
