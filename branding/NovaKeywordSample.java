package com.wassgo.mobile;

import java.util.Arrays;

// Fixed-duration acquisition never waits for a VAD trigger. Validation is
// performed only after every sample has been captured in RAM.
public final class NovaKeywordSample {
    public static final int FRAME=320, FRAMES=120, LENGTH=FRAME*FRAMES;
    private final short[] pcm=new short[LENGTH];
    private int size=0;
    public void reset(){Arrays.fill(pcm,(short)0);size=0;}
    public boolean accept(short[] frame){
        if(frame.length!=FRAME)throw new IllegalArgumentException("frame size");
        if(size<LENGTH){System.arraycopy(frame,0,pcm,size,FRAME);size+=FRAME;}
        return size==LENGTH;
    }
    public short[] fullSample(){return size==LENGTH?pcm.clone():null;}
    public int progress(){return size/FRAME;}
    public static final class Result {
        public final short[] samples;public final double peakDb,noiseDb;public final String reason;
        Result(short[] s,double p,double n,String r){samples=s;peakDb=p;noiseDb=n;reason=r;}
        public boolean usable(){return samples!=null;}
    }
    private static double db(double rms){return Math.max(-96,20*Math.log10(Math.max(.5,rms)/32768));}
    public Result finish(double ambient){
        if(size!=LENGTH)return new Result(null,-96,ambient,"incomplete");
        double[] levels=new double[FRAMES];int clipped=0;double peak=-96;
        for(int i=0;i<FRAMES;i++){
            double sum=0;
            for(int j=0;j<FRAME;j++){int x=pcm[i*FRAME+j];sum+=(double)x*x;if(Math.abs(x)>=32760)clipped++;}
            levels[i]=db(Math.sqrt(sum/FRAME));peak=Math.max(peak,levels[i]);
        }
        double[] sorted=levels.clone();Arrays.sort(sorted);
        // Use the quieter part of this window in addition to the initial room
        // measurement. The lower estimate avoids an accidentally loud calibration.
        double noise=Math.max(-96,Math.min(Double.isFinite(ambient)?ambient:-96,sorted[FRAMES/5]));
        double upper=sorted[FRAMES-4];
        if(peak<-86||upper<-88)return new Result(null,peak,noise,"silence");
        if(clipped>LENGTH/50)return new Result(null,peak,noise,"clipped");
        if(upper-noise<2.5||upper-sorted[FRAMES/5]<2.5)return new Result(null,peak,noise,"noise");
        // Trim only AFTER capture, using relative energy rather than the old
        // live trigger. Include 80 ms pre/post-roll for weak consonants.
        double cut=Math.max(noise+1,upper-14);
        int first=-1,last=-1,active=0;
        for(int i=0;i<FRAMES;i++)if(levels[i]>=cut){if(first<0)first=i;last=i;active++;}
        if(active<4||first<0)return new Result(null,peak,noise,"short");
        int begin=Math.max(0,first-4)*FRAME,end=Math.min(FRAMES,last+5)*FRAME;
        if(end-begin<2000)return new Result(null,peak,noise,"short");
        return new Result(Arrays.copyOfRange(pcm,begin,end),peak,noise,"");
    }
}
