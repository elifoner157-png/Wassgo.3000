package com.wassgo.mobile;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name="NovaKeywordLab")
public final class NovaKeywordLab extends Plugin {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler main=new Handler(Looper.getMainLooper());
    private final AtomicInteger generation=new AtomicInteger(),targetRevision=new AtomicInteger();
    private volatile boolean foreground=true;
    private volatile int session=-1;
    private volatile AudioRecord recorder;
    private volatile String target="idle";
    private boolean current(int token){return foreground&&generation.get()==token;}
    private synchronized void stopNow(){
        generation.incrementAndGet();targetRevision.incrementAndGet();session=-1;target="idle";
        if(recorder!=null)try{recorder.stop();}catch(RuntimeException ignored){}
    }
    @PluginMethod public synchronized void start(PluginCall call){
        Integer id=call.getInt("session");
        if(id==null||!foreground||session!=-1){call.reject("Test oturumu açılamadı.");return;}
        if(ContextCompat.checkSelfPermission(getContext(),Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){call.reject("Mikrofon izni gerekli.");return;}
        int token=generation.incrementAndGet();session=id;target="idle";targetRevision.incrementAndGet();
        worker.execute(()->capture(call,id,token));
    }
    @PluginMethod public synchronized void setTarget(PluginCall call){
        Integer id=call.getInt("session");String value=call.getString("target");
        if(id==null||id!=session||!foreground||value==null||!Arrays.asList("ac","kapat","oku","other","test","idle").contains(value)){
            call.reject("Geçersiz test oturumu.");return;
        }
        target=value;targetRevision.incrementAndGet();call.resolve();
    }
    @PluginMethod public synchronized void stop(PluginCall call){
        Integer id=call.getInt("session");if(id!=null&&id==session)stopNow();call.resolve();
    }
    private void event(int token,int id,String type,JSObject data){
        main.post(()->{if(current(token)){data.put("session",id);data.put("type",type);notifyListeners("labEvent",data);}});
    }
    private void capture(PluginCall call,int id,int token){
        AudioRecord rec=null;boolean started=false;
        NovaKeywordModel model=new NovaKeywordModel();
        short[] frame=new short[NovaKeywordSegmenter.FRAME];
        try{
            int min=AudioRecord.getMinBufferSize(16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
            if(min<=0)throw new IllegalStateException("format");
            // MIC first: no SpeechRecognizer, no speech intent and no start/stop beep requests.
            rec=new AudioRecord(MediaRecorder.AudioSource.MIC,16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min*2,6400));
            if(rec.getState()!=AudioRecord.STATE_INITIALIZED)throw new IllegalStateException("recorder");
            synchronized(this){if(!current(token)){call.reject("İptal edildi.");return;}recorder=rec;rec.startRecording();}
            if(rec.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IllegalStateException("recording");
            call.resolve();started=true;
            NovaKeywordSegmenter segmenter=new NovaKeywordSegmenter();
            long end=SystemClock.elapsedRealtime()+240000;
            int seen=targetRevision.get(),ticks=0;boolean calibrated=false;
            while(current(token)&&SystemClock.elapsedRealtime()<end){
                int pos=0;while(pos<frame.length&&current(token)){
                    int n=rec.read(frame,pos,frame.length-pos);if(n<0)throw new IllegalStateException("read");if(n>0)pos+=n;
                }
                if(!current(token))break;
                int rev=targetRevision.get();String label=target;
                if(rev!=seen){seen=rev;segmenter.resetUtterance();}
                short[] utterance=segmenter.accept(frame);
                if(!calibrated&&segmenter.calibrated()){calibrated=true;event(token,id,"ready",new JSObject());}
                if(++ticks%10==0){JSObject e=new JSObject();e.put("level",segmenter.level());e.put("noise",segmenter.noise());e.put("threshold",segmenter.threshold());event(token,id,"level",e);}
                if(utterance==null)continue;
                try{
                    if(!current(token)||rev!=targetRevision.get()||"idle".equals(label))continue;
                    if("test".equals(label)){
                        NovaKeywordModel.Prediction p=model.predict(utterance);
                        if(!current(token)||rev!=targetRevision.get())continue;
                        JSObject e=new JSObject();e.put("label",p.label);e.put("distance",p.distance);e.put("limit",p.limit);event(token,id,"prediction",e);
                    }else{
                        boolean added=model.enroll(label,utterance);
                        if(!current(token)||rev!=targetRevision.get())continue;
                        JSObject e=new JSObject();e.put("label",label);e.put("count",model.count(label));e.put("accepted",added);e.put("ready",model.ready());event(token,id,"enrolled",e);
                        if(model.count(label)>=NovaKeywordModel.EXAMPLES){
                            synchronized(this){if(current(token)&&rev==targetRevision.get()){target="idle";targetRevision.incrementAndGet();}}
                        }
                    }
                }finally{Arrays.fill(utterance,(short)0);}
            }
            if(current(token))event(token,id,"finished",new JSObject());
        }catch(Exception | LinkageError e){
            if(!started)call.reject("Ses laboratuvarı mikrofonu açılamadı.");
            else if(current(token))event(token,id,"failure",new JSObject());
        }finally{
            model.clear();Arrays.fill(frame,(short)0);
            synchronized(this){
                if(rec!=null){try{rec.stop();}catch(Exception ignored){}try{rec.release();}catch(Exception ignored){}}
                if(recorder==rec)recorder=null;
                if(generation.get()==token){session=-1;target="idle";}
            }
        }
    }
    @Override protected void handleOnPause(){foreground=false;stopNow();}
    @Override protected void handleOnResume(){foreground=true;}
    @Override protected void handleOnDestroy(){foreground=false;stopNow();worker.shutdown();}
}
