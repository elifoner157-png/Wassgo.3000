package com.wassgo.mobile;

// PCM only; no audio is persisted. Avoid amplifying silence into a hallucination.
public final class NovaWhisperInput {
    public static final class Prepared {
        public final float[] samples;public final double gain,inputDb;
        Prepared(float[] s,double g,double d){samples=s;gain=g;inputDb=d;}
    }
    public static Prepared prepare(short[] pcm,boolean boost){
        if(pcm==null||pcm.length<1600||pcm.length>48000)return null;
        float[] out=new float[pcm.length];double sum=0,peak=0;double prev=0,high=0;
        for(int i=0;i<pcm.length;i++){
            double x=pcm[i]/32768.0;
            high=.95*(high+x-prev);prev=x;double sample=boost?high:x;out[i]=(float)sample;sum+=sample*sample;peak=Math.max(peak,Math.abs(sample));
        }
        double rms=Math.sqrt(sum/pcm.length),db=20*Math.log10(Math.max(1e-9,rms));
        if(peak<.00015||rms<.000025)return null;
        double gain=boost?Math.min(20,Math.min(.085/Math.max(rms,1e-6),.92/peak)):1;
        gain=Math.max(.1,gain);
        for(int i=0;i<out.length;i++)out[i]=(float)Math.max(-.97,Math.min(.97,out[i]*gain));
        return new Prepared(out,gain,db);
    }
}
