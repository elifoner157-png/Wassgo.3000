package com.wassgo.mobile;

import java.util.Arrays;

public final class NovaVoiceGainTest {
    private static short[] wave(int amplitude) {
        short[] samples = new short[1600];
        for (int i=0; i<samples.length; i++) samples[i] = (short)Math.round(amplitude * Math.sin(i * 0.17));
        return samples;
    }
    private static double rms(short[] samples) {
        double sum=0;
        for (short s:samples) sum+=(double)s*s;
        return Math.sqrt(sum/samples.length);
    }
    private static void check(boolean ok, String message) {
        if(!ok) throw new AssertionError(message);
    }
    private static void calibrate(NovaVoiceGain gain, int amplitude) {
        for(int i=0;i<8;i++){short[] f=wave(amplitude);gain.process(f,f.length);}
    }
    public static void main(String[] args) {
        NovaVoiceGain gain=new NovaVoiceGain();
        calibrate(gain,25);
        short[] quiet=wave(160);double before=rms(quiet);
        gain.process(quiet,quiet.length);
        check(rms(quiet)>before*2.0,"Low-volume signal must rise");
        check(rms(quiet)<=before*12.0,"Bounded maximum gain");
        short[] silence=new short[1600];gain.process(silence,silence.length);
        check(rms(silence)==0,"No signal generated from silence");
        gain.reset();calibrate(gain,180);
        short[] noise=wave(180), unchanged=noise.clone();gain.process(noise,noise.length);
        check(Arrays.equals(noise,unchanged),"Stationary ambient signal stays unchanged");
        gain.reset();calibrate(gain,25);
        short[] loud=wave(28000), original=loud.clone();gain.process(loud,loud.length);
        check(Arrays.equals(loud,original),"Loud signal passes unchanged");
        short[] peak=wave(100);peak[50]=Short.MIN_VALUE;gain.process(peak,peak.length);
        check(peak[50]==Short.MIN_VALUE,"No peak overflow or wrap");
        gain.reset();calibrate(gain,25);
        short[] partial=wave(120);short last=partial[1599];gain.process(partial,800);
        check(partial[1599]==last,"Unread samples untouched");
        gain.reset();short[] first=wave(130), firstCopy=first.clone();gain.process(first,first.length);
        check(Arrays.equals(first,firstCopy),"New recognition epoch starts at unity");
        gain.reset();calibrate(gain,4);
        short[] whisper=wave(32);double whisperBefore=rms(whisper);gain.process(whisper,whisper.length);
        check(rms(whisper)>whisperBefore*3.0,"Very weak signal above quiet floor gains more");
        System.out.println("NovaVoiceGain: 9 synthetic signal checks PASS");
    }
}
