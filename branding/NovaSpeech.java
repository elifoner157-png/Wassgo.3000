package com.wassgo.mobile;

import android.Manifest;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name = "NovaSpeech")
public class NovaSpeech extends Plugin {
    private static final int RATE = 16000;
    private static final String ASSET = "nova-tr-0.3";
    private static final String GRAMMAR = "[\"aç\",\"kapat\",\"reddet\",\"redd et\",\"bitir\",\"açma\",\"kabul et\",\"cevapla\",\"aramayı aç\",\"aramayı kapat\",\"görüşmeyi bitir\",\"nova aç\",\"nova kapat\",\"nova bitir\",\"[unk]\"]";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final AtomicInteger generation = new AtomicInteger();
    private volatile AudioRecord recorder;
    private volatile boolean foreground = true, armed;
    private volatile int session = -1;
    private Model model;
    private File modelDirectory;

    // Model files only; microphone PCM is never stored or transmitted.
    private void copyAssets(AssetManager assets, String path, File target) throws IOException {
        String[] children = assets.list(path);
        if (children != null && children.length > 0) {
            if (!target.isDirectory() && !target.mkdirs()) throw new IOException("Model directory");
            for (String child : children) copyAssets(assets, path + "/" + child, new File(target, child));
        } else {
            File parent = target.getParentFile();
            if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw new IOException("Model parent");
            try (InputStream in = assets.open(path); OutputStream out = new FileOutputStream(target)) {
                byte[] buf = new byte[65536]; int n;
                while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            }
        }
    }
    private Model getModel() throws IOException {
        if (model != null) return model;
        modelDirectory = new File(getContext().getFilesDir(), ASSET);
        File ready = new File(modelDirectory, ".complete");
        if (!ready.isFile()) {
            copyAssets(getContext().getAssets(), ASSET, modelDirectory);
            if (!ready.createNewFile() && !ready.isFile()) throw new IOException("Model marker");
        }
        model = new Model(modelDirectory.getAbsolutePath());
        return model;
    }
    @PluginMethod
    public void prepare(PluginCall call) {
        worker.execute(() -> { try { getModel(); call.resolve(); } catch (Exception | LinkageError e) { call.reject("Türkçe ses modeli açılamadı."); } });
    }
    private synchronized void stopCapture() {
        generation.incrementAndGet(); armed = false; session = -1;
        AudioRecord old = recorder;
        if (old != null) { try { old.stop(); } catch (Exception ignored) {} }
    }
    @PluginMethod
    public synchronized void stop(PluginCall call) {
        Integer id = call.getInt("session");
        if (id == null || id == session) stopCapture();
        call.resolve();
    }
    @PluginMethod
    public synchronized void setArmed(PluginCall call) {
        Integer id = call.getInt("session");
        if (id != null && session == id && foreground) armed = Boolean.TRUE.equals(call.getBoolean("armed"));
        call.resolve();
    }
    @PluginMethod
    public synchronized void start(PluginCall call) {
        Integer id = call.getInt("session");
        if (id == null || !foreground) { call.reject("Uygulama ön planda değil."); return; }
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Mikrofon izni gerekli."); return;
        }
        stopCapture();
        int token = generation.get();
        session = id; armed = Boolean.TRUE.equals(call.getBoolean("armed"));
        worker.execute(() -> capture(call, token, id));
    }
    private boolean current(int token) { return generation.get() == token && foreground; }
    private void capture(PluginCall call, int token, int id) {
        AudioRecord rec = null; boolean resolved = false;
        try {
            Model m = getModel();
            if (!current(token)) { call.reject("Dinleme iptal edildi."); return; }
            boolean dynamic = (new File(modelDirectory, "graph/HCLr.fst").isFile() && new File(modelDirectory, "graph/Gr.fst").isFile()) || (new File(modelDirectory, "HCLr.fst").isFile() && new File(modelDirectory, "Gr.fst").isFile());
            try (Recognizer recognizer = dynamic ? new Recognizer(m, RATE, GRAMMAR) : new Recognizer(m, RATE)) {
                int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                if (min <= 0) throw new IOException("Mikrofon biçimi desteklenmiyor");
                rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min * 2, 6400));
                if (rec.getState() != AudioRecord.STATE_INITIALIZED) throw new IOException("Mikrofon açılamadı");
                synchronized (this) {
                    if (!current(token)) { call.reject("Dinleme iptal edildi."); return; }
                    recorder = rec;
                    rec.startRecording();
                }
                if (rec.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new IOException("Mikrofon başlamadı");
                call.resolve(); resolved = true;
                short[] samples = new short[1600];
                boolean previouslyArmed = false;
                while (current(token)) {
                    int n = rec.read(samples, 0, samples.length);
                    if (!current(token)) break;
                    if (n < 0) throw new IOException("Mikrofon girişi kesildi");
                    if (n == 0) continue;
                    if (!armed) { previouslyArmed = false; continue; }
                    if (!previouslyArmed) { recognizer.reset(); previouslyArmed = true; }
                    // Endpointing remains inside one AudioRecord stream; no Android SpeechRecognizer restarts.
                    if (recognizer.acceptWaveForm(samples, n)) {
                        String result = new JSONObject(recognizer.getResult()).optString("text", "").trim();
                        if (!result.isEmpty() && armed && current(token)) {
                            main.post(() -> {
                                if (armed && current(token)) {
                                    JSObject event = new JSObject(); event.put("session", id); event.put("text", result);
                                    notifyListeners("result", event);
                                }
                            });
                        }
                    }
                }
            }
        } catch (Exception | LinkageError e) {
            if (!resolved) call.reject("Sessiz Türkçe ses tanıma başlatılamadı.");
            else if (current(token)) main.post(() -> {
                if (current(token)) { JSObject event = new JSObject(); event.put("session", id); notifyListeners("voiceError", event); }
            });
        } finally {
            synchronized (this) {
                if (rec != null) { try { rec.stop(); } catch (Exception ignored) {} try { rec.release(); } catch (Exception ignored) {} }
                if (recorder == rec) recorder = null;
                if (generation.get() == token) { session = -1; armed = false; }
            }
        }
    }
    @Override protected void handleOnPause() { foreground = false; stopCapture(); }
    @Override protected void handleOnResume() { foreground = true; }
    @Override protected void handleOnDestroy() {
        foreground = false; stopCapture();
        worker.execute(() -> { if (model != null) { model.close(); model = null; } });
        worker.shutdown();
    }
}
