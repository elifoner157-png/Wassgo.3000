package com.wassgo.mobile;

import android.Manifest;
import android.content.pm.PackageManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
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
    private volatile boolean boost=true;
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
        if(id==null||id!=session||!foreground||!ready||value==null||!Arrays.asList("once","wholeOnce","compareOnce","continuous","idle").contains(value)){
            call.reject("Geçersiz test oturumu.");return;
        }
        if(!"idle".equals(mode)&&!("continuous".equals(mode)&&"idle".equals(value))){call.reject("Önce mevcut testi bitir.");return;}
        boost=!Boolean.FALSE.equals(call.getBoolean("boost"));mode=value;revisions.incrementAndGet();call.resolve();
    }
    @PluginMethod public synchronized void stop(PluginCall call){
        Integer id=call.getInt("session");if(id!=null&&id==session)stopNow();call.resolve();
    }
    private void event(int token,int id,String type,JSObject e){
        main.post(()->{if(current(token)){e.put("session",id);e.put("type",type);notifyListeners("whisperEvent",e);}});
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
    private static String wavBase64(short[] pcm){
        ByteBuffer b=ByteBuffer.allocate(44+pcm.length*2).order(ByteOrder.LITTLE_ENDIAN);
        b.put(new byte[]{82,73,70,70});b.putInt(36+pcm.length*2);
        b.put(new byte[]{87,65,86,69,102,109,116,32});b.putInt(16);b.putShort((short)1);b.putShort((short)1);
        b.putInt(16000);b.putInt(32000);b.putShort((short)2);b.putShort((short)16);
        b.put(new byte[]{100,97,116,97});b.putInt(pcm.length*2);
        for(short x:pcm)b.putShort(x);
        try{return Base64.encodeToString(b.array(),Base64.NO_WRAP);}finally{Arrays.fill(b.array(),(byte)0);}
    }
    private void queueDecode(OfflineRecognizer recognizer,short[] pcm,AtomicBoolean busy,int id,int token,int rev,boolean single,boolean enhance,double peakDb,double noiseDb,short[] cloudPcm,boolean uncertain){
        if(!busy.compareAndSet(false,true)){Arrays.fill(pcm,(short)0);if(cloudPcm!=null)Arrays.fill(cloudPcm,(short)0);return;}
        event(token,id,"processing",new JSObject());
        decoder.execute(()->{
            NovaWhisperInput.Prepared input=null;OfflineStream stream=null;
            try{
                if(!current(token)||rev!=revisions.get())return;
                input=NovaWhisperInput.prepare(pcm,enhance);
                JSObject e=new JSObject();e.put("peakDb",peakDb);e.put("noiseDb",noiseDb);e.put("uncertain",uncertain);
                if(input==null){e.put("text","");e.put("reason","weak");}
                else{
                    long start=SystemClock.elapsedRealtime();
                    stream=recognizer.createStream();stream.acceptWaveform(input.samples,16000);recognizer.decode(stream);
                    String text=recognizer.getResult(stream).getText().trim();if(text.length()>500)text=text.substring(0,500);
                    e.put("text",text);e.put("gain",input.gain);e.put("inputDb",input.inputDb);e.put("latencyMs",SystemClock.elapsedRealtime()-start);
                    e.put("reason",text.isEmpty()?"no_text":"");
                }
                if(current(token)&&rev==revisions.get()){if(cloudPcm!=null)e.put("wav",wavBase64(cloudPcm));if(single)completeOnce(token,rev);event(token,id,single?"onceResult":"result",e);}
            }catch(Exception | LinkageError ex){if(current(token)&&rev==revisions.get()){if(single)completeOnce(token,rev);event(token,id,"decodeError",new JSObject());}}
            finally{
                if(stream!=null)try{stream.release();}catch(Exception ignored){}
                if(input!=null)Arrays.fill(input.samples,0);Arrays.fill(pcm,(short)0);if(cloudPcm!=null)Arrays.fill(cloudPcm,(short)0);busy.set(false);
            }
        });
    }
    private String transcribe(OfflineRecognizer recognizer,NovaWhisperInput.Prepared input){
        if(input==null)return "";
        OfflineStream stream=recognizer.createStream();
        try{stream.acceptWaveform(input.samples,16000);recognizer.decode(stream);
            String t=recognizer.getResult(stream).getText().trim();return t.length()>500?t.substring(0,500):t;
        }finally{stream.release();}
    }
    private void queueCompare(OfflineRecognizer recognizer,short[] pcm,NovaQuietAudio.Profile profile,AtomicBoolean busy,int id,int token,int rev,boolean uncertain){
        if(!busy.compareAndSet(false,true)){Arrays.fill(pcm,(short)0);completeOnce(token,rev);event(token,id,"decodeError",new JSObject());return;}
        event(token,id,"processing",new JSObject());
        decoder.execute(()->{
            NovaWhisperInput.Prepared baseline=null;NovaQuietAudio.Result improved=null;
            try{
                if(!current(token)||rev!=revisions.get())return;
                baseline=NovaWhisperInput.prepare(pcm,true);long start=SystemClock.elapsedRealtime();
                String before=transcribe(recognizer,baseline);long beforeMs=SystemClock.elapsedRealtime()-start;
                if(!current(token)||rev!=revisions.get())return;
                improved=NovaQuietAudio.prepare(pcm,profile);start=SystemClock.elapsedRealtime();
                String after=transcribe(recognizer,improved.input);long afterMs=SystemClock.elapsedRealtime()-start;
                if(current(token)&&rev==revisions.get()){
                    JSObject e=new JSObject();e.put("baselineText",before);e.put("baselineLatencyMs",beforeMs);
                    e.put("text",after);e.put("latencyMs",afterMs);e.put("snrDb",improved.snrDb);
                    e.put("uncertain",uncertain||improved.snrDb<3);
                    if(improved.input!=null){e.put("gain",improved.input.gain);e.put("inputDb",improved.input.inputDb);}
                    completeOnce(token,rev);event(token,id,"onceResult",e);
                }
            }catch(Exception | LinkageError ex){if(current(token)&&rev==revisions.get()){completeOnce(token,rev);event(token,id,"decodeError",new JSObject());}}
            finally{if(baseline!=null)Arrays.fill(baseline.samples,0);if(improved!=null&&improved.input!=null)Arrays.fill(improved.input.samples,0);Arrays.fill(pcm,(short)0);busy.set(false);}
        });
    }
    private void capture(PluginCall call,int id,int token){
        AudioRecord rec=null;OfflineRecognizer recognizer=null;boolean started=false;
        final AtomicBoolean busy=new AtomicBoolean(false);
        NovaKeywordSample fixed=new NovaKeywordSample();
        short[] frame=new short[NovaKeywordSegmenter.FRAME];
        short[] ambient=new short[16000];int ambientPos=0;NovaQuietAudio.Profile profile=null;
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
            long end=SystemClock.elapsedRealtime()+240000;
            int seen=revisions.get(),ticks=0;boolean submitted=false;
            while(current(token)&&SystemClock.elapsedRealtime()<end){
                int pos=0;while(pos<frame.length&&current(token)){int n=rec.read(frame,pos,frame.length-pos);if(n<0)throw new IllegalStateException("read");if(n>0)pos+=n;}
                if(!current(token))break;
                int rev=revisions.get();String selected=mode;boolean enhance=boost;
                if(rev!=seen){seen=rev;segmenter.resetUtterance();fixed.reset();submitted=false;if("once".equals(selected)||"cloudOnce".equals(selected)||"wholeOnce".equals(selected)||"compareOnce".equals(selected))event(token,id,"recording",new JSObject());}
                if(ambientPos+frame.length<=ambient.length){System.arraycopy(frame,0,ambient,ambientPos,frame.length);ambientPos+=frame.length;}
                short[] utterance=segmenter.accept(frame);
                if(!ready&&segmenter.calibrated()&&ambientPos==ambient.length){profile=NovaQuietAudio.calibrate(ambient);Arrays.fill(ambient,(short)0);ready=true;event(token,id,"ready",new JSObject());}
                if(++ticks%10==0){JSObject e=new JSObject();e.put("level",segmenter.level());e.put("noise",segmenter.noise());event(token,id,"level",e);}
                if("continuous".equals(selected)&&utterance!=null){
                    if(!busy.get()&&current(token)&&rev==revisions.get())queueDecode(recognizer,utterance,busy,id,token,rev,false,enhance,-1,segmenter.noise(),null,false);
                    else Arrays.fill(utterance,(short)0);
                    continue;
                }
                if(utterance!=null)Arrays.fill(utterance,(short)0);
                if((!"once".equals(selected)&&!"cloudOnce".equals(selected)&&!"wholeOnce".equals(selected)&&!"compareOnce".equals(selected))||submitted||!current(token)||rev!=revisions.get())continue;
                if(!fixed.accept(frame))continue;
                submitted=true;NovaKeywordSample.Result sample=fixed.finish(segmenter.noise());
                boolean compare="compareOnce".equals(selected);boolean whole="wholeOnce".equals(selected)||compare;
                boolean qualityOk=!"silence".equals(sample.reason)&&!"clipped".equals(sample.reason)&&!"incomplete".equals(sample.reason);
                short[] cloudPcm="cloudOnce".equals(selected)&&qualityOk?fixed.fullSample():null;
                short[] localPcm=whole&&qualityOk?fixed.fullSample():sample.samples;
                if(localPcm!=sample.samples&&sample.samples!=null)Arrays.fill(sample.samples,(short)0);
                fixed.reset();
                if(localPcm!=null){
                    if(busy.get()){if(cloudPcm!=null)Arrays.fill(cloudPcm,(short)0);Arrays.fill(localPcm,(short)0);completeOnce(token,rev);event(token,id,"decodeError",new JSObject());}
                    else if(compare)queueCompare(recognizer,localPcm,profile,busy,id,token,rev,!sample.usable());
                    else queueDecode(recognizer,localPcm,busy,id,token,rev,true,enhance,sample.peakDb,sample.noiseDb,cloudPcm,whole&&!sample.usable());
                }else{
                    completeOnce(token,rev);JSObject e=new JSObject();e.put("text","");e.put("reason",sample.reason);e.put("peakDb",sample.peakDb);e.put("noiseDb",sample.noiseDb);if(cloudPcm!=null){e.put("wav",wavBase64(cloudPcm));Arrays.fill(cloudPcm,(short)0);}event(token,id,"onceResult",e);
                }
            }
            if(current(token))event(token,id,"finished",new JSObject());
        }catch(Exception | LinkageError e){
            if(!started)call.reject("Whisper modeli veya mikrofon açılamadı.");
            else if(current(token))event(token,id,"failure",new JSObject());
        }finally{
            Arrays.fill(frame,(short)0);Arrays.fill(ambient,(short)0);fixed.reset();
            synchronized(this){if(rec!=null){try{rec.stop();}catch(Exception ignored){}try{rec.release();}catch(Exception ignored){}}if(recorder==rec)recorder=null;if(generations.get()==token){session=-1;ready=false;mode="idle";}}
            if(recognizer!=null){final OfflineRecognizer old=recognizer;decoder.execute(()->{try{old.release();}catch(Exception ignored){}});}
        }
    }
    @Override protected void handleOnPause(){foreground=false;stopNow();}
    @Override protected void handleOnResume(){foreground=true;}
    @Override protected void handleOnDestroy(){foreground=false;stopNow();reader.execute(()->decoder.shutdown());reader.shutdown();}
}
