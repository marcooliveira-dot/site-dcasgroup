package com.dcasgroup.quiosque;

import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native management client. Run by the visible service; credentials never enter the WebView. */
final class RemoteControl {
    static final String SERVER="https://novosite.dcasgroup.com.br";
    interface Host { JSONObject status() throws Exception; String execute(JSONObject command) throws Exception; void notice(String text); }
    private final SharedPreferences prefs; private final Host host;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final ExecutorService network=Executors.newSingleThreadExecutor();
    private boolean active, busy, disposed;
    RemoteControl(SharedPreferences prefs,Host host){this.prefs=prefs;this.host=host;}
    boolean linked(){return prefs.contains("remoteToken");}
    void start(){active=true;main.removeCallbacks(tick);main.post(tick);}
    void stop(){active=false;main.removeCallbacks(tick);}
    void close(){disposed=true;stop();network.shutdownNow();}
    private final Runnable tick=()->poll();
    void enroll(String code,String name){
        if(busy||disposed)return;busy=true;
        network.execute(()->{
            try{
                JSONObject input=new JSONObject().put("code",code).put("name",name);
                JSONObject response=request("enroll",input,null);
                main.post(()->{busy=false;if(disposed)return;prefs.edit().putString("remoteToken",response.optString("token")).putString("remoteId",response.optString("id")).remove("remoteAcks").commit();host.notice("Tablet vinculado ao DCAS Studio.");if(active){main.removeCallbacks(tick);main.post(tick);}});
            }catch(Exception e){main.post(()->{busy=false;if(!disposed)host.notice(e.getMessage()==null?"Falha ao vincular. Verifique a conexão.":e.getMessage());});}
        });
    }
    private void poll(){
        if(disposed||!active)return;
        if(busy||!linked()){main.postDelayed(tick,15000);return;}
        try{
            JSONObject input=new JSONObject().put("status",host.status()).put("acks",new JSONArray(prefs.getString("remoteAcks","[]")));
            String token=prefs.getString("remoteToken","");busy=true;
            network.execute(()->{
                try{JSONObject response=request("poll",input,token);main.post(()->{busy=false;if(disposed)return;boolean executed=active&&accept(response.optJSONArray("commands"));main.removeCallbacks(tick);if(active)main.postDelayed(tick,executed?300:15000);});}
                catch(Exception e){main.post(()->{busy=false;if(disposed)return;if(e instanceof Revoked){prefs.edit().remove("remoteToken").remove("remoteId").remove("remoteAcks").apply();host.notice("O vínculo remoto foi revogado. O PIN local continua ativo.");}schedule();});}
            });
        }catch(Exception e){schedule();}
    }
    private void schedule(){main.removeCallbacks(tick);if(active&&!disposed)main.postDelayed(tick,15000);}
    private boolean accept(JSONArray commands){
        if(commands==null)return false;
        boolean executed=false;
        for(int i=0;i<commands.length();i++)try{
            JSONObject command=commands.getJSONObject(i);String id=command.getString("id");JSONArray acks=new JSONArray(prefs.getString("remoteAcks","[]"));boolean seen=false;
            for(int a=0;a<acks.length();a++)if(id.equals(acks.getJSONObject(a).optString("id")))seen=true;
            if(seen||command.optLong("expires")<System.currentTimeMillis())continue;
            executed=true;boolean ok=true;String message;
            try{message=host.execute(command);}catch(Exception e){ok=false;message=e.getMessage()==null?"Comando não executado.":e.getMessage();}
            acks.put(new JSONObject().put("id",id).put("ok",ok).put("message",message));
            JSONArray bounded=new JSONArray();for(int a=Math.max(0,acks.length()-100);a<acks.length();a++)bounded.put(acks.get(a));
            prefs.edit().putString("remoteAcks",bounded.toString()).commit();
        }catch(Exception ignored){}
        return executed;
    }
    private static final class Revoked extends Exception { Revoked(){super("Vínculo revogado.");} }
    private JSONObject request(String endpoint,JSONObject body,String token)throws Exception{
        HttpsURLConnection connection=(HttpsURLConnection)new URL(SERVER+"/api/devices/"+endpoint).openConnection();
        try{
            connection.setRequestMethod("POST");connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(10000);connection.setReadTimeout(10000);connection.setDoOutput(true);connection.setRequestProperty("Content-Type","application/json");
            if(token!=null)connection.setRequestProperty("Authorization","Bearer "+token);
            byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);connection.setFixedLengthStreamingMode(bytes.length);
            try(java.io.OutputStream out=connection.getOutputStream()){out.write(bytes);}
            int status=connection.getResponseCode();if(status==401&&token!=null)throw new Revoked();
            InputStream stream=status>=400?connection.getErrorStream():connection.getInputStream();ByteArrayOutputStream data=new ByteArrayOutputStream();
            if(stream!=null)try(InputStream in=stream){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(data.size()+n>262144)throw new Exception("Resposta do servidor excedeu o limite.");data.write(buf,0,n);}}
            JSONObject response;try{response=new JSONObject(new String(data.toByteArray(),StandardCharsets.UTF_8));}catch(Exception e){throw new Exception("Controle remoto indisponível neste servidor. Atualize o servidor DCAS.");}
            if(status!=200)throw new Exception(response.optString("error","Servidor indisponível."));return response;
        }finally{connection.disconnect();}
    }
}
