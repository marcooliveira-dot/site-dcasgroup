package com.dcasgroup.quiosque;

import android.app.ActivityOptions;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Locale;

final class CompanionApps {
    static final String CODE="br.com.dcasfacilities.dcascode", PONTO="br.com.dcasfacilities.ponto";
    private static final String[] PACKAGES={CODE,PONTO};
    private static final String[] NAMES={"Dcas Code · QR Code","Ponto DCAS"};
    private static final String[] CERTIFICATES={"b68924636ac7e375e835070edefc6aaede515e990e79d187d2d6879d44739e03","69fec32a62e1a681ea34c2f6e1f73b3e5fb504a4739bf054573a22b6924d656b"};
    static boolean known(String pkg){return CODE.equals(pkg)||PONTO.equals(pkg);}
    private static String digest(byte[] bytes)throws Exception{StringBuilder out=new StringBuilder();for(byte b:MessageDigest.getInstance("SHA-256").digest(bytes))out.append(String.format(Locale.ROOT,"%02x",b&255));return out.toString();}
    static JSONArray inventory(Context c)throws Exception{
        JSONArray result=new JSONArray();PackageManager pm=c.getPackageManager();
        for(int i=0;i<PACKAGES.length;i++){
            JSONObject app=new JSONObject().put("package",PACKAGES[i]).put("name",NAMES[i]).put("installed",false).put("trusted",false).put("enabled",false).put("version","");
            try{
                PackageInfo info=pm.getPackageInfo(PACKAGES[i],Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES);
                Signature[] signatures=Build.VERSION.SDK_INT>=28?info.signingInfo.getApkContentsSigners():info.signatures;
                boolean trusted=signatures!=null&&signatures.length==1&&CERTIFICATES[i].equals(digest(signatures[0].toByteArray()));
                app.put("installed",true).put("trusted",trusted).put("enabled",pm.getApplicationInfo(PACKAGES[i],0).enabled&&pm.getLaunchIntentForPackage(PACKAGES[i])!=null).put("version",info.versionName==null?"":info.versionName);
            }catch(PackageManager.NameNotFoundException absent){}
            result.put(app);
        }
        return result;
    }
    static boolean ready(Context c,String pkg)throws Exception{
        JSONArray apps=inventory(c);for(int i=0;i<apps.length();i++){JSONObject app=apps.getJSONObject(i);if(pkg.equals(app.getString("package")))return app.getBoolean("installed")&&app.getBoolean("trusted")&&app.getBoolean("enabled");}return false;
    }
    static String[] packages(Context c,String extra){
        ArrayList<String> list=new ArrayList<>();list.add(c.getPackageName());
        if(Build.VERSION.SDK_INT>=28)for(String pkg:PACKAGES)try{if(ready(c,pkg))list.add(pkg);}catch(Exception ignored){}
        if(extra!=null&&!list.contains(extra))list.add(extra);return list.toArray(new String[0]);
    }
    static DevicePolicyManager policy(Context c){return (DevicePolicyManager)c.getSystemService(Context.DEVICE_POLICY_SERVICE);}
    static boolean managed(Context c){return policy(c).isDeviceOwnerApp(c.getPackageName());}
    static ComponentName admin(Context c){return new ComponentName(c,KioskAdminReceiver.class);}
    static void configure(Context c){
        DevicePolicyManager dpm=policy(c);IntentFilter home=new IntentFilter(Intent.ACTION_MAIN);home.addCategory(Intent.CATEGORY_HOME);home.addCategory(Intent.CATEGORY_DEFAULT);
        dpm.addPersistentPreferredActivity(admin(c),home,new ComponentName(c,MainActivity.class));
        dpm.setLockTaskPackages(admin(c),packages(c,null));
        if(Build.VERSION.SDK_INT>=28)dpm.setLockTaskFeatures(admin(c),DevicePolicyManager.LOCK_TASK_FEATURE_HOME);
    }
    static void open(Context c,String pkg)throws Exception{
        if(!known(pkg)||!ready(c,pkg))throw new Exception("Aplicativo ausente, desativado ou com assinatura diferente do APK autorizado.");
        boolean kiosk=c.getSharedPreferences("admin",0).getBoolean("kiosk",false);
        if(kiosk&&(!managed(c)||Build.VERSION.SDK_INT<28))throw new Exception("A troca de apps com bloqueio exige Android 9 ou superior em modo dedicado. Encerre a fixação pelo Admin para usar sem bloqueio.");
        Intent launch=c.getPackageManager().getLaunchIntentForPackage(pkg);if(launch==null)throw new Exception("O aplicativo não possui tela de abertura.");launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if(kiosk){configure(c);ActivityOptions options=ActivityOptions.makeBasic();options.setLockTaskEnabled(true);c.startActivity(launch,options.toBundle());}else c.startActivity(launch);
    }
    static void home(Context c){
        Intent launch=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if(managed(c)&&c.getSharedPreferences("admin",0).getBoolean("kiosk",false)&&Build.VERSION.SDK_INT>=28){ActivityOptions options=ActivityOptions.makeBasic();options.setLockTaskEnabled(true);c.startActivity(launch,options.toBundle());}else c.startActivity(launch);
    }
    private CompanionApps(){}
}
