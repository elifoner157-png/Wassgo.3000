package com.wassgo.whisperpilot;
import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioRecord;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.MediaRecorder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.webkit.*;
import android.view.WindowManager;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private WebView web;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private volatile boolean foreground=false;
    private volatile int generation=0;
    private Thread reader;
    private AudioRecord recorder;
    private boolean waitingPermission=false;
    private final AtomicInteger pending=new AtomicInteger();
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xff09151e);
        getWindow().setNavigationBarColor(0xff09151e);
        web=new WebView(this);setContentView(web);WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
        s.setDomStorageEnabled(false);s.setJavaScriptCanOpenWindowsAutomatically(false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
        });
        web.addJavascriptInterface(new Bridge(),"NativeMic");
        web.loadUrl("file:///android_asset/index.html");
    }
    private void js(String code){if(web!=null)web.evaluateJavascript(code,null);}
    private void fail(String text){stopMic(false);js("window.pilotFailed("+JSONObject.quote(text)+")");}
    public final class Bridge {
        @JavascriptInterface public void start(){ui.post(()->requestMic());}
        @JavascriptInterface public void stop(){ui.post(()->stopMic(false));}
    }
    private void requestMic(){
        if(!foreground||reader!=null){js("window.pilotFailed('Mikrofon henüz hazır değil.')");return;}
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            waitingPermission=true;requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},2);
        }else startMic();
    }
    @Override public void onRequestPermissionsResult(int req,String[] p,int[] grants){
        super.onRequestPermissionsResult(req,p,grants);
        if(req!=2||!waitingPermission)return;
        waitingPermission=false;
        if(grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED){ui.postDelayed(()->{if(foreground)startMic();else fail("Uygulama ön planda değil.");},300);}
        else fail("Mikrofon izni verilmedi.");
    }
    private void startMic(){
        if(!foreground||reader!=null){fail("Mikrofon hazır değil.");return;}
        int min=AudioRecord.getMinBufferSize(16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
        if(min<=0){fail("16 kHz mikrofon desteklenmiyor.");return;}
        boolean raw="true".equalsIgnoreCase(((AudioManager)getSystemService(Context.AUDIO_SERVICE)).getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED));
        int source=raw?MediaRecorder.AudioSource.UNPROCESSED:MediaRecorder.AudioSource.MIC;
        AudioRecord r=null;
        try{
            r=new AudioRecord(source,16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min,12800));
            if(r.getState()!=AudioRecord.STATE_INITIALIZED)throw new IllegalStateException();
            r.startRecording();if(r.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IllegalStateException();
        }catch(Exception ex){if(r!=null)r.release();fail("Mikrofon başlatılamadı.");return;}
        final AudioRecord input=r;recorder=r;final int run=++generation;
        js("window.pilotStarted("+JSONObject.quote(raw?"Ham mikrofon":"Standart mikrofon")+")");
        reader=new Thread(()->{
            short[] pcm=new short[640];byte[] buf=new byte[1280];int offset=0;
            try{
                while(run==generation&&foreground){
                    int n=input.read(pcm,offset,pcm.length-offset,AudioRecord.READ_BLOCKING);
                    if(n<=0)throw new IllegalStateException("read");
                    offset+=n;if(offset<pcm.length)continue;offset=0;
                    for(int i=0;i<pcm.length;i++){buf[2*i]=(byte)pcm[i];buf[2*i+1]=(byte)(pcm[i]>>8);}
                    if(pending.incrementAndGet()>8){pending.decrementAndGet();throw new IllegalStateException("overload");}
                    String packet=Base64.encodeToString(buf,Base64.NO_WRAP);
                    ui.post(()->{try{if(run==generation&&foreground)js("window.pilotFrame("+JSONObject.quote(packet)+")");}finally{pending.decrementAndGet();}});
                }
            }catch(Exception e){ui.post(()->{if(run==generation)fail("Mikrofon akışı kesildi veya işlem yetişmedi.");});}
            finally{try{input.stop();}catch(Exception ignored){}input.release();ui.post(()->{if(recorder==input)recorder=null;});}
        },"NovaPilotAudio");
        final Thread t=reader;reader.start();
        new Thread(()->{try{t.join();}catch(InterruptedException ignored){}ui.post(()->{if(reader==t)reader=null;});},"NovaPilotJoin").start();
    }
    private void stopMic(boolean inform){
        generation++;AudioRecord r=recorder;recorder=null;
        if(r!=null)try{r.stop();}catch(Exception ignored){}
        if(inform)js("window.pilotStopped()");
    }
    @Override protected void onResume(){super.onResume();foreground=true;}
    @Override protected void onPause(){foreground=false;if(!waitingPermission)stopMic(true);super.onPause();}
    @Override protected void onDestroy(){stopMic(false);if(web!=null){web.removeJavascriptInterface("NativeMic");web.destroy();web=null;}super.onDestroy();}
}
