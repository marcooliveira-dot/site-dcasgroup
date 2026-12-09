package com.dcasgroup.quiosque;

import android.app.Service;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.widget.Toast;
import org.json.JSONObject;

/** Visible corporate management agent; no screen capture, usage access or accessibility service. */
public final class DeviceAgentService extends Service implements RemoteControl.Host {
    private RemoteControl remote;private SharedPreferences prefs;private final Handler handler=new Handler();
    @Override public void onCreate(){
        super.onCreate();prefs=getSharedPreferences("admin",MODE_PRIVATE);
        NotificationManager notifications=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
        notifications.createNotificationChannel(new NotificationChannel("dcas-management","Gerenciamento DCAS",NotificationManager.IMPORTANCE_LOW));
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification notification=new Notification.Builder(this,"dcas-management").setSmallIcon(android.R.drawable.ic_popup_sync).setContentTitle("DCAS · aparelho vinculado").setContentText("Controle remoto ativo para os aplicativos da empresa.").setContentIntent(open).setOngoing(true).build();
        if(Build.VERSION.SDK_INT>=34)startForeground(12,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);else startForeground(12,notification);
        remote=new RemoteControl(prefs,this);
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){if(!prefs.contains("remoteToken")||!prefs.getBoolean("remoteEnabled",true)){stopSelf();return START_NOT_STICKY;}remote.start();return START_STICKY;}
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public void onDestroy(){handler.removeCallbacksAndMessages(null);if(remote!=null)remote.close();super.onDestroy();}
    public JSONObject status()throws Exception{
        Intent battery=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));int level=battery==null?-1:battery.getIntExtra("level",-1),scale=battery==null?100:battery.getIntExtra("scale",100);
        android.app.ActivityManager am=(android.app.ActivityManager)getSystemService(ACTIVITY_SERVICE);
        return new JSONObject().put("version","1.3.0").put("model",Build.MANUFACTURER+" "+Build.MODEL).put("managed",CompanionApps.managed(this)).put("kiosk",am.getLockTaskModeState()!=android.app.ActivityManager.LOCK_TASK_MODE_NONE).put("home",prefs.getString("homeUrl",NavigationPolicy.HOME)).put("battery",level>=0&&scale>0?level*100/scale:-1).put("apps",CompanionApps.inventory(this)).put("agent",true);
    }
    private void requireManaged()throws Exception{if(!CompanionApps.managed(this))throw new Exception("Este comando exige um dispositivo dedicado.");}
    public String execute(JSONObject command)throws Exception{
        String action=command.getString("action");
        switch(action){
            case "open_code":requireManaged();CompanionApps.open(this,CompanionApps.CODE);return "Abertura do Dcas Code solicitada ao Android.";
            case "open_ponto":requireManaged();CompanionApps.open(this,CompanionApps.PONTO);return "Abertura do Ponto DCAS solicitada ao Android.";
            case "home":requireManaged();CompanionApps.home(this);return "Retorno ao quiosque solicitado ao Android.";
            case "lock":requireManaged();if(!prefs.contains("pin"))throw new Exception("Cadastre primeiro o PIN local.");CompanionApps.configure(this);prefs.edit().putBoolean("kiosk",true).commit();CompanionApps.home(this);return "Ativação do quiosque solicitada ao Android.";
            case "unlock":requireManaged();prefs.edit().putBoolean("kiosk",false).commit();CompanionApps.policy(this).setLockTaskPackages(CompanionApps.admin(this),new String[0]);CompanionApps.policy(this).clearPackagePersistentPreferredActivities(CompanionApps.admin(this),getPackageName());return "Modo quiosque liberado pela administração.";
            case "reboot":requireManaged();handler.postDelayed(()->{try{CompanionApps.policy(this).reboot(CompanionApps.admin(this));}catch(Exception e){notice("Android recusou o reinício do aparelho.");}},1500);return "Reinício solicitado; confirme pela próxima conexão.";
            case "set_url":{
                String address=command.getString("url");java.net.URI uri=new java.net.URI(address);String host=uri.getHost();boolean corporate=false;
                for(String domain:new String[]{"dcasgroup.com.br","dcasgroup.com","dcasfacilities.com.br"})if(host!=null&&(host.equals(domain)||host.endsWith("."+domain)))corporate=true;
                if(!corporate||!NavigationPolicy.allowed(address))throw new Exception("Endereço corporativo inválido.");prefs.edit().putString("homeUrl",address).commit();
                return pageAction(action);
            }
            case "reload":case "restart":return pageAction(action);
            default:throw new Exception("Comando não reconhecido.");
        }
    }
    private String pageAction(String action){
        prefs.edit().putString("remotePageAction",action).commit();
        MainActivity current=MainActivity.visible();
        if(current!=null){current.consumeRemotePageAction();return "Solicitação aplicada à tela do quiosque.";}
        if(CompanionApps.managed(this)){CompanionApps.home(this);return "Solicitação registrada; o Android foi acionado para abrir o quiosque.";}
        return "Registrado. Será aplicado quando o usuário abrir o quiosque.";
    }
    public void notice(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();if(!prefs.contains("remoteToken"))stopSelf();}
}
