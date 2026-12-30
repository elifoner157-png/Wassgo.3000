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
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineWhisperModelConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import java.util.Arrays;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name="NovaWhisperLab")
public final class NovaWhisperLab extends Plugin {
    private final ExecutorService reader=Executors.newSingleThreadExecutor(),decoder=Executors.newSingleThreadExecutor();
    private final Handler main=new Handler(Looper.getMainLooper());
    private final AtomicInteger generations=new AtomicInteger(),revisions=new AtomicInteger();
    private volatile boolean foreground=true;
    private volatile int session=-1;
    private volatile AudioRecord recorder;
    private volatile String mode="idle";
    
    private volatile boolean ready=false;
    private boolean current(int token){return foreground&&generations.get()==token;}
    private synchronized void stopNow(){
        generations.incrementAndGet();revisions.incrementAndGet();session=-1;mode="idle";ready=false;
        if(recorder!=null)try{recorder.stop();}catch(RuntimeException ignored){}
    }
    @PluginMethod public synchronized void start(PluginCall call){
        Integer id=call.getInt("session");
        if(id==null||!foreground||session!=-1){call.reject("Test oturumu açılamadı.");return;}
        if(ContextCompat.checkSelfPermission(getContext(),Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){call.reject("Mikrofon izni gerekli.");return;}
        int token=generations.incrementAndGet();session=id;mode="idle";ready=false;revisions.incrementAndGet();
        reader.execute(()->capture(call,id,token));
    }
    @PluginMethod public synchronized void mode(PluginCall call){
        Integer id=call.getInt("session");String value=call.getString("mode");
        if(id==null||id!=session||!foreground||!ready||value==null||!Arrays.asList("once","continuous","idle").contains(value)){
            call.reject("Geçersiz test oturumu.");return;
        }
        if(!"idle".equals(mode)&&!("continuous".equals(mode)&&"idle".equals(value))){call.reject("Önce mevcut testi bitir.");return;}
        mode=value;revisions.incrementAndGet();call.resolve();
    }
    @PluginMethod public synchronized void stop(PluginCall call){
        Integer id=call.getInt("session");if(id!=null&&id==session)stopNow();call.resolve();
    }
    private void event(int token,int id,String type,JSObject e){
        main.post(()->{if(current(token)){e.put("session",id);e.put("type",type);notifyListeners("whisperEvent",e);}});
    }
    private void revisionEvent(int token,int id,int revision,String type,JSObject e){
        main.post(()->{if(current(token)&&revisions.get()==revision){e.put("session",id);e.put("type",type);notifyListeners("whisperEvent",e);}});
    }
    private OfflineRecognizer createModel(){
        String root="nova-whisper-base/";
        OfflineWhisperModelConfig whisper=new OfflineWhisperModelConfig();
        whisper.setEncoder(root+"base-encoder.int8.onnx");whisper.setDecoder(root+"base-decoder.int8.onnx");
        whisper.setLanguage("tr");whisper.setTask("transcribe");whisper.setTailPaddings(3000);
        OfflineModelConfig model=new OfflineModelConfig();
        model.setWhisper(whisper);model.setTokens(root+"base-tokens.txt");model.setNumThreads(2);model.setDebug(false);model.setProvider("cpu");
        OfflineRecognizerConfig config=new OfflineRecognizerConfig();config.setModelConfig(model);
        return new OfflineRecognizer(getContext().getAssets(),config);
    }
    private void completeOnce(int token,int rev){
        synchronized(this){if(current(token)&&rev==revisions.get()){mode="idle";revisions.incrementAndGet();}}
    }
    private void queueDecode(OfflineRecognizer recognizer,short[] pcm,AtomicBoolean busy,int id,int token,int rev,boolean single,NovaWhisperGate.Profile profile){
        NovaWhisperGate.Result evidence=NovaWhisperGate.assess(pcm,profile);
        if(!evidence.accepted()){
            Arrays.fill(pcm,(short)0);
            if(single&&current(token)&&rev==revisions.get()){
                JSObject e=new JSObject();e.put("text","");e.put("reason",evidence.reason);e.put("activeMs",evidence.activeMs);e.put("marginDb",evidence.marginDb);e.put("decoded",false);
                completeOnce(token,rev);revisionEvent(token,id,rev+1,"onceResult",e);
            }
            return;
        }
        if(!busy.compareAndSet(false,true)){Arrays.fill(pcm,(short)0);if(single){completeOnce(token,rev);revisionEvent(token,id,rev+1,"decodeError",new JSObject());}return;}
        revisionEvent(token,id,rev,"processing",new JSObject());
        decoder.execute(()->{
            NovaWhisperInput.Prepared input=null;OfflineStream stream=null;
            try{
                if(!current(token)||rev!=revisions.get())return;
                input=NovaWhisperInput.prepare(pcm,true);
                JSObject e=new JSObject();e.put("activeMs",evidence.activeMs);e.put("marginDb",evidence.marginDb);
                e.put("decoded",input!=null);e.put("uncertain",evidence.marginDb<6);
                if(input==null){e.put("text","");e.put("reason","weak");}
                else{
                    long start=SystemClock.elapsedRealtime();
                    stream=recognizer.createStream();stream.acceptWaveform(input.samples,16000);recognizer.decode(stream);
                    String text=recognizer.getResult(stream).getText().trim();if(text.length()>500)text=text.substring(0,500);
                    e.put("text",text);e.put("gain",input.gain);e.put("inputDb",input.inputDb);e.put("latencyMs",SystemClock.elapsedRealtime()-start);
                    e.put("reason",text.isEmpty()?"no_text":"");
                }
                if(current(token)&&rev==revisions.get()){if(single)completeOnce(token,rev);revisionEvent(token,id,rev+(single?1:0),single?"onceResult":"result",e);}
            }catch(Exception | LinkageError ex){if(current(token)&&rev==revisions.get()){if(single)completeOnce(token,rev);revisionEvent(token,id,rev+(single?1:0),"decodeError",new JSObject());}}
            finally{
                if(stream!=null)try{stream.release();}catch(Exception ignored){}
                if(input!=null)Arrays.fill(input.samples,0);Arrays.fill(pcm,(short)0);busy.set(false);
            }
        });
    }
    private void capture(PluginCall call,int id,int token){
        AudioRecord rec=null;OfflineRecognizer recognizer=null;boolean started=false;
        final AtomicBoolean busy=new AtomicBoolean(false);short[] pending=null;
        NovaKeywordSample fixed=new NovaKeywordSample();
        short[] frame=new short[NovaKeywordSegmenter.FRAME];
        short[] ambient=new short[16000];int ambientPos=0;NovaWhisperGate.Profile profile=null; NovaWhisperGate.Collector collector=new NovaWhisperGate.Collector();
        try{
            // Serialize model initialization/release with all inference.
            recognizer=decoder.submit(()->current(token)?createModel():null).get();
            if(recognizer==null||!current(token)){call.reject("Test iptal edildi.");return;}
            int min=AudioRecord.getMinBufferSize(16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT);
            if(min<=0)throw new IllegalStateException("format");
            rec=new AudioRecord(MediaRecorder.AudioSource.MIC,16000,AudioFormat.CHANNEL_IN_MONO,AudioFormat.ENCODING_PCM_16BIT,Math.max(min*2,6400));
            if(rec.getState()!=AudioRecord.STATE_INITIALIZED)throw new IllegalStateException("recorder");
            synchronized(this){if(!current(token)){call.reject("Test iptal edildi.");return;}recorder=rec;rec.startRecording();}
            if(rec.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IllegalStateException("recording");
            call.resolve();started=true;
            NovaKeywordSegmenter segmenter=new NovaKeywordSegmenter();
            long end=SystemClock.elapsedRealtime()+600000;
            int seen=revisions.get(),ticks=0,settle=0;boolean submitted=false;
            while(current(token)&&SystemClock.elapsedRealtime()<end){
                int pos=0;while(pos<frame.length&&current(token)){int n=rec.read(frame,pos,frame.length-pos);if(n<0)throw new IllegalStateException("read");if(n>0)pos+=n;}
                if(!current(token))break;
                int rev=revisions.get();String selected=mode;
                if(rev!=seen){seen=rev;segmenter.resetUtterance();collector.reset();fixed.reset();submitted=false;settle=8;if(pending!=null){Arrays.fill(pending,(short)0);pending=null;}}
                if(ambientPos+frame.length<=ambient.length){System.arraycopy(frame,0,ambient,ambientPos,frame.length);ambientPos+=frame.length;}
                short[] utterance=segmenter.accept(frame);
                if(!ready&&segmenter.calibrated()&&ambientPos==ambient.length){profile=NovaWhisperGate.calibrate(ambient);Arrays.fill(ambient,(short)0);ready=true;event(token,id,"ready",new JSObject());}
                if(++ticks%10==0){JSObject e=new JSObject();e.put("level",segmenter.level());e.put("noise",segmenter.noise());event(token,id,"level",e);}
                if(utterance!=null)Arrays.fill(utterance,(short)0); // meter only
                if(!ready||!current(token)||rev!=revisions.get())continue;
                if(settle>0){if(--settle==0&&"once".equals(selected))revisionEvent(token,id,rev,"recording",new JSObject());continue;}
                if("continuous".equals(selected)){
                    if(pending!=null&&!busy.get()){queueDecode(recognizer,pending,busy,id,token,rev,false,profile);pending=null;}
                    short[] next=collector.accept(frame,profile);
                    if(next!=null){
                        if(!busy.get())queueDecode(recognizer,next,busy,id,token,rev,false,profile);
                        else if(pending==null)pending=next;
                        else{Arrays.fill(next,(short)0);revisionEvent(token,id,rev,"overload",new JSObject());}
                    }
                    continue;
                }
                if(!"once".equals(selected)||submitted)continue;
                if(!fixed.accept(frame))continue;
                submitted=true;short[] sample=fixed.fullSample();fixed.reset();
                queueDecode(recognizer,sample,busy,id,token,rev,true,profile);
            }
            if(current(token))event(token,id,"finished",new JSObject());
        }catch(Exception | LinkageError e){
            if(!started)call.reject("Whisper modeli veya mikrofon açılamadı.");
            else if(current(token))event(token,id,"failure",new JSObject());
        }finally{
            Arrays.fill(frame,(short)0);Arrays.fill(ambient,(short)0);if(pending!=null)Arrays.fill(pending,(short)0);collector.reset();fixed.reset();
            synchronized(this){if(rec!=null){try{rec.stop();}catch(Exception ignored){}try{rec.release();}catch(Exception ignored){}}if(recorder==rec)recorder=null;if(generations.get()==token){session=-1;ready=false;mode="idle";}}
            if(recognizer!=null){final OfflineRecognizer old=recognizer;decoder.execute(()->{try{old.release();}catch(Exception ignored){}});}
        }
    }
    @Override protected void handleOnPause(){foreground=false;stopNow();}
    @Override protected void handleOnResume(){foreground=true;}
    @Override protected void handleOnDestroy(){foreground=false;stopNow();reader.execute(()->decoder.shutdown());reader.shutdown();}
}
