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
import java.util.Map;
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
        if(id==null||id!=session||!foreground||value==null||!Arrays.asList("ac","kapat","oku","other","test","test_once","idle").contains(value)){
            call.reject("Geçersiz test oturumu.");return;
        }
        if(!"idle".equals(target)&&!("test".equals(target)&&"idle".equals(value))){call.reject("Önce mevcut örneğin tamamlanmasını bekle.");return;}
        target=value;targetRevision.incrementAndGet();call.resolve();
    }
    @PluginMethod public synchronized void stop(PluginCall call){
        Integer id=call.getInt("session");if(id!=null&&id==session)stopNow();call.resolve();
    }
    private void event(int token,int id,String type,JSObject data){
        main.post(()->{if(current(token)){data.put("session",id);data.put("type",type);notifyListeners("labEvent",data);}});
    }
    private void putPrediction(JSObject e,NovaKeywordModel.Prediction p){
        e.put("label",p.label);e.put("candidate",p.candidate);e.put("decisionReason",p.reason);
        e.put("distance",p.distance);e.put("limit",p.limit);e.put("secondExample",p.secondExample);
        e.put("negativeDistance",p.negativeDistance);e.put("otherCommandDistance",p.otherCommandDistance);
        JSObject scores=new JSObject();for(Map.Entry<String,Double> item:p.scores.entrySet())scores.put(item.getKey(),item.getValue());
        e.put("scores",scores);
    }
    private void capture(PluginCall call,int id,int token){
        AudioRecord rec=null;boolean started=false;
        NovaKeywordModel model=new NovaKeywordModel();
        NovaKeywordSample fixed=new NovaKeywordSample();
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
                if(rev!=seen){
                    seen=rev;segmenter.resetUtterance();fixed.reset();
                    if(!"idle".equals(label)&&!"test".equals(label)){
                        JSObject e=new JSObject();e.put("label",label);e.put("frames",NovaKeywordSample.FRAMES);event(token,id,"recording",e);
                    }
                }
                short[] utterance=segmenter.accept(frame);
                if(!calibrated&&segmenter.calibrated()){calibrated=true;event(token,id,"ready",new JSObject());}
                if(++ticks%10==0){JSObject e=new JSObject();e.put("level",segmenter.level());e.put("noise",segmenter.noise());e.put("threshold",segmenter.threshold());event(token,id,"level",e);}
                // Continuous test keeps automatic segmentation; training and
                // the optional single test use a full 2.4-second fixed capture.
                if("test".equals(label)){
                    if(utterance!=null)try{
                        NovaKeywordModel.Prediction p=model.predict(utterance);
                        if(current(token)&&rev==targetRevision.get()){
                            JSObject e=new JSObject();putPrediction(e,p);event(token,id,"prediction",e);
                        }
                    }finally{Arrays.fill(utterance,(short)0);}
                    continue;
                }
                if(utterance!=null)Arrays.fill(utterance,(short)0);
                if("idle".equals(label)||!calibrated||!current(token)||rev!=targetRevision.get())continue;
                boolean complete=fixed.accept(frame);
                if(fixed.progress()%10==0&&!complete){
                    JSObject e=new JSObject();e.put("label",label);e.put("progress",fixed.progress());e.put("total",NovaKeywordSample.FRAMES);event(token,id,"progress",e);
                }
                if(!complete)continue;
                NovaKeywordSample.Result sample=fixed.finish(segmenter.noise());
                try{
                    if(!current(token)||rev!=targetRevision.get())continue;
                    JSObject e=new JSObject();e.put("peakDb",sample.peakDb);e.put("noiseDb",sample.noiseDb);e.put("reason",sample.reason);
                    boolean single="test_once".equals(label);
                    if(single){
                        if(sample.usable()){
                            NovaKeywordModel.Prediction p=model.predict(sample.samples);
                            putPrediction(e,p);
                        }else{e.put("label","");e.put("distance",-1);e.put("limit",-1);e.put("decisionReason","sample_invalid");}
                    }else{
                        boolean added=sample.usable()&&model.enroll(label,sample.samples);
                        if(sample.usable()&&!added)e.put("reason","model");
                        e.put("label",label);e.put("count",model.count(label));e.put("accepted",added);e.put("ready",model.ready());
                        if(added&&model.count(label)==NovaKeywordModel.EXAMPLES&&model.ready()){
                            JSObject quality=new JSObject();
                            for(Map.Entry<String,Integer> item:model.trainingSeparation().entrySet())quality.put(item.getKey(),item.getValue());
                            e.put("trainingSeparation",quality);
                        }
                    }
                    // Each tap accepts exactly one sample (or explicit failure).
                    synchronized(this){
                        if(!current(token)||rev!=targetRevision.get())continue;
                        target="idle";targetRevision.incrementAndGet();
                    }
                    event(token,id,single?"singlePrediction":"enrolled",e);
                }finally{if(sample.samples!=null)Arrays.fill(sample.samples,(short)0);fixed.reset();}

            }
            if(current(token))event(token,id,"finished",new JSObject());
        }catch(Exception | LinkageError e){
            if(!started)call.reject("Ses laboratuvarı mikrofonu açılamadı.");
            else if(current(token))event(token,id,"failure",new JSObject());
        }finally{
            model.clear();fixed.reset();Arrays.fill(frame,(short)0);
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
