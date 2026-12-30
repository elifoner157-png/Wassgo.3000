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
import org.json.JSONArray;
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
    private volatile String mode = "call";
    private volatile int armEpoch = 0;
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
        generation.incrementAndGet(); armEpoch++; armed = false; session = -1;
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
        if (id != null && session == id && foreground) { boolean next = Boolean.TRUE.equals(call.getBoolean("armed")); if (next != armed) armEpoch++; armed = next; }
        call.resolve();
    }
    private String validMode(String value) {
        return "dictate".equals(value) || "message".equals(value) || "diagnostic".equals(value) ? value : "call";
    }
    @PluginMethod
    public synchronized void setMode(PluginCall call) {
        Integer id = call.getInt("session");
        if (id != null && session == id && foreground) { mode = validMode(call.getString("mode")); armEpoch++; }
        call.resolve();
    }
    private Recognizer recognizerFor(Model m) throws IOException {
        // Open vocabulary: unrelated speech must not be forced into one of a
        // handful of commands. Decisions are made only after final recognition.
        Recognizer r = new Recognizer(m, RATE);
        r.setWords(true);
        return r;
    }
    private double minConfidence(JSONObject result) {
        JSONArray words = result.optJSONArray("result");
        if (words == null || words.length() == 0) return -1;
        double min = 1.0;
        for (int i = 0; i < words.length(); i++) {
            JSONObject word = words.optJSONObject(i);
            double conf = word == null ? -1 : word.optDouble("conf", -1);
            if (!Double.isFinite(conf) || conf < 0 || conf > 1) return -1;
            min = Math.min(min, conf);
        }
        return min;
    }
    private static double dbfs(short[] samples, int length) {
        long sum = 0;
        for (int i = 0; i < length; i++) sum += (long) samples[i] * samples[i];
        return Math.max(-96.0, 20.0 * Math.log10(Math.max(1.0, Math.sqrt((double) sum / length)) / 32768.0));
    }
    private AudioRecord newRecorder(int source, int size) {
        AudioRecord candidate = null;
        try {
            candidate = new AudioRecord(source, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
            if (candidate.getState() == AudioRecord.STATE_INITIALIZED) return candidate;
        } catch (RuntimeException ignored) {}
        if (candidate != null) candidate.release();
        return null;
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
        session = id; mode = validMode(call.getString("mode")); armed = Boolean.TRUE.equals(call.getBoolean("armed"));
        final boolean preferMic = !"recognition".equals(call.getString("source"));
        final String profile = call.getString("profile", "quiet");
        final Float ambientDb = call.getFloat("ambientDb", Float.NaN);
        worker.execute(() -> capture(call, token, id, preferMic, profile, ambientDb == null ? Double.NaN : ambientDb.doubleValue()));
    }
    private boolean current(int token) { return generation.get() == token && foreground; }
    private void capture(PluginCall call, int token, int id, boolean preferMic, String profile, double ambientDb) {
        AudioRecord rec = null; Recognizer recognizer = null; boolean resolved = false;
        try {
            Model m = getModel();
            if (!current(token)) { call.reject("Dinleme iptal edildi."); return; }
            {
                String selected = mode;
                recognizer = recognizerFor(m);
                int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                if (min <= 0) throw new IOException("Mikrofon biçimi desteklenmiyor");
                int requested = preferMic ? MediaRecorder.AudioSource.MIC : MediaRecorder.AudioSource.VOICE_RECOGNITION;
                int actual = requested;
                rec = newRecorder(actual, Math.max(min * 2, 6400));
                if (rec == null) {
                    actual = preferMic ? MediaRecorder.AudioSource.VOICE_RECOGNITION : MediaRecorder.AudioSource.MIC;
                    rec = newRecorder(actual, Math.max(min * 2, 6400));
                }
                if (rec == null) throw new IOException("Mikrofon açılamadı");
                final String source = actual == MediaRecorder.AudioSource.MIC ? "mic" : "recognition";
                synchronized (this) {
                    if (!current(token)) { call.reject("Dinleme iptal edildi."); return; }
                    recorder = rec;
                    rec.startRecording();
                }
                if (rec.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING) throw new IOException("Mikrofon başlamadı");
                JSObject started = new JSObject(); started.put("source", source);
                call.resolve(started); resolved = true;
                short[] samples = new short[1600];
                NovaVoiceGain voiceGain = new NovaVoiceGain(profile, actual == requested ? ambientDb : Double.NaN);
                int seenEpoch = -1, meterTick = 0;
                while (current(token)) {
                    int n = rec.read(samples, 0, samples.length);
                    if (!current(token)) break;
                    if (n < 0) throw new IOException("Mikrofon girişi kesildi");
                    if (n == 0) continue;
                    String wanted = mode;
                    if (!selected.equals(wanted)) { recognizer.close(); recognizer = null; recognizer = recognizerFor(m); selected = wanted; seenEpoch = -1; }
                    if (!armed) { seenEpoch = -1; continue; }
                    int epoch = armEpoch;
                    if (seenEpoch != epoch) { recognizer.reset(); voiceGain.reset(); seenEpoch = epoch; meterTick = 0; }
                    // Local low-volume enhancement before passing PCM to Vosk.
                    boolean meter = "diagnostic".equals(selected) && ++meterTick % 2 == 0;
                    double inputDb = meter ? dbfs(samples, n) : 0;
                    voiceGain.process(samples, n);
                    if (meter) {
                        double outputDb = dbfs(samples, n);
                        main.post(() -> {
                            if (armed && current(token) && armEpoch == epoch && "diagnostic".equals(mode)) {
                                JSObject e = new JSObject(); e.put("session", id); e.put("source", source);
                                e.put("inputDb", inputDb); e.put("outputDb", outputDb);
                                notifyListeners("voiceLevel", e);
                            }
                        });
                    }
                    // Endpointing remains inside one AudioRecord stream; no Android SpeechRecognizer restarts.
                    if (recognizer.acceptWaveForm(samples, n)) {
                        JSONObject decoded = new JSONObject(recognizer.getResult());
                        String result = decoded.optString("text", "").trim();
                        double confidence = minConfidence(decoded);
                        if (!result.isEmpty() && armed && current(token)) {
                            main.post(() -> {
                                if (armed && current(token) && armEpoch == epoch) {
                                    JSObject event = new JSObject(); event.put("session", id); event.put("text", result); event.put("mode", mode); event.put("confidence", confidence);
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
            if (recognizer != null) try { recognizer.close(); } catch (Exception ignored) {}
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

