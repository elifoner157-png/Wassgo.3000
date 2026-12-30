package com.wassgo.mobile;

import java.util.Arrays;

/**
 * Bounded adaptive microphone gain for 16-bit mono PCM.
 * Observes recent low-level frames; never gates, stores or transmits audio.
 * One instance per capture, reset on a new armed recognition epoch.
 */
final class NovaVoiceGain {
    private static final int HISTORY = 24;
    private final double maxGain, targetRms, minFloor, minThreshold, floorRatio, calibrationFloor;
    NovaVoiceGain() { this("quiet", Double.NaN); }
    NovaVoiceGain(String profile, double ambientDb) {
        if ("normal".equals(profile)) { maxGain=4.0; targetRms=1000; minFloor=16; minThreshold=30; floorRatio=1.6; }
        else if ("whisper".equals(profile)) { maxGain=24.0; targetRms=2200; minFloor=4; minThreshold=8; floorRatio=1.25; }
        else { maxGain=12.0; targetRms=1400; minFloor=8; minThreshold=15; floorRatio=1.35; }
        calibrationFloor = Double.isFinite(ambientDb) && ambientDb >= -90 && ambientDb <= -25
            ? Math.max(minFloor, 32768.0 * Math.pow(10.0, ambientDb / 20.0)) : Double.NaN;
    }
    private static final double LIMIT_PEAK = 30000.0;
    private final double[] history = new double[HISTORY];
    private final double[] sorted = new double[HISTORY];
    private int count, cursor;
    private double gain = 1.0;

    void reset() {
        count = cursor = 0;
        gain = 1.0;
    }

    void process(short[] pcm, int length) {
        if (length <= 0 || length > pcm.length) return;
        long squares = 0;
        int peak = 0;
        for (int i = 0; i < length; i++) {
            int value = pcm[i];
            squares += (long) value * value;
            peak = Math.max(peak, Math.abs(value));
        }
        double rms = Math.sqrt((double) squares / length);
        // Bootstrap from a few frames before adding gain. Lower quartile of the
        // preceding ~2.4 seconds follows the quiet interval, not transient peaks.
        double floor = Double.isFinite(calibrationFloor) ? calibrationFloor : minFloor;
        if (count >= 3) {
            System.arraycopy(history, 0, sorted, 0, count);
            Arrays.sort(sorted, 0, count);
            double measured = Math.max(minFloor, sorted[(count - 1) / 4]);
            // A measured floor seeds the first frames; current room conditions
            // gradually take precedence after the first ~1.5 seconds.
            double weight = Double.isFinite(calibrationFloor) ? Math.max(0, 1.0 - count / 15.0) : 0;
            floor = weight > 0 ? calibrationFloor * weight + measured * (1 - weight) : measured;
        }
        history[cursor] = rms;
        cursor = (cursor + 1) % HISTORY;
        if (count < HISTORY) count++;
        double threshold = Math.max(minThreshold, floor * floorRatio);
        if ((count <= 3 && !Double.isFinite(calibrationFloor)) || rms <= threshold || peak == 0 || rms >= targetRms) {
            gain = 1.0;
            return;
        }

        // Gradually increase gain only when the signal rises above the ambient
        // estimate. Loud/peaky signals pass through unchanged, preserving speech.
        double strength = Math.min(1.0, (rms - threshold) / Math.max(8.0, threshold * 0.55));
        double requested = 1.0 + (Math.min(maxGain, targetRms / rms) - 1.0) * strength;
        double safeGain = Math.max(1.0, LIMIT_PEAK / peak);
        double from = Math.min(gain, safeGain);
        double to = Math.min(safeGain, from + (requested - from) * 0.8);
        if (to < 1.0) to = 1.0;
        for (int i = 0; i < length; i++) {
            double ramp = from + (to - from) * (i + 1.0) / length;
            long value = Math.round(pcm[i] * ramp);
            pcm[i] = (short) Math.max(Short.MIN_VALUE, Math.min(Short.MAX_VALUE, value));
        }
        gain = to;
    }
}
