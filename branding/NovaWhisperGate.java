package com.wassgo.mobile;
import java.util.Arrays;

// Acoustic evidence only, not speaker identification or model confidence.
public final class NovaWhisperGate {
    static final int FRAME=320;
    public static final class Profile {
        final double raw,high;
        Profile(double r,double h){raw=r;high=h;}
    }
    public static final class Result {
        public final String reason;public final int activeMs;public final double marginDb;
        Result(String r,int ms,double d){reason=r;activeMs=ms;marginDb=d;}
        public boolean accepted(){return reason.isEmpty();}
    }
    private static double db(double sum){return Math.max(-96,10*Math.log10(Math.max(1e-12,sum/FRAME/(32768.0*32768.0))));}
    private static double[] levels(short[] pcm,int start){
        double raw=0,high=0,prev=pcm[start],hp=0;
        for(int i=start;i<start+FRAME;i++){double x=pcm[i];hp=.95*(hp+x-prev);prev=x;raw+=x*x;high+=hp*hp;}
        return new double[]{db(raw),db(high)};
    }
    public static Profile calibrate(short[] pcm){
        if(pcm==null||pcm.length<16000)throw new IllegalArgumentException("ambient");
        int n=pcm.length/FRAME;double[] raw=new double[n],high=new double[n];
        for(int i=0;i<n;i++){double[] l=levels(pcm,i*FRAME);raw[i]=l[0];high[i]=l[1];}
        Arrays.sort(raw);Arrays.sort(high);return new Profile(raw[n*3/4],high[n*3/4]);
    }
    static boolean hot(double[] l,Profile p){return l[0]>=Math.max(-87,p.raw+3)&&l[1]>=Math.max(-87,p.high+4);}
    public static Result assess(short[] pcm,Profile p){
        if(pcm==null||p==null||pcm.length<FRAME*5)return new Result("short",0,0);
        int n=pcm.length/FRAME,active=0,clip=0,window=0,best=0;double margin=-96;
        for(int i=0;i<n;i++){
            double[] l=levels(pcm,i*FRAME);boolean h=hot(l,p);
            margin=Math.max(margin,Math.min(l[0]-p.raw,l[1]-p.high));
            if(h)active++;
            window=((window<<1)|(h?1:0))&255;best=Math.max(best,Integer.bitCount(window));
        }
        for(short x:pcm)if(Math.abs((int)x)>=32760)clip++;
        String reason=clip>pcm.length/50?"clipped":active==0?"silence":best<5||active<5?"short":active>n*.90&&n>=80?"noise":"";
        return new Result(reason,active*20,margin);
    }
    // Separate rolling collector for this diagnostic only. A single recorder
    // remains open; at most 2.4s per utterance, no forced decode of long noise.
    public static final class Collector {
        private final short[] pre=new short[FRAME*12],pcm=new short[FRAME*120];
        private int preFrames=0,next=0,size=0,hot=0,quiet=0;private boolean capturing=false,blocked=false;
        public void reset(){Arrays.fill(pre,(short)0);Arrays.fill(pcm,(short)0);preFrames=next=size=hot=quiet=0;capturing=blocked=false;}
        public short[] accept(short[] frame,Profile p){
            boolean h=NovaWhisperGate.hot(levels(frame,0),p);
            if(blocked){quiet=h?0:quiet+1;if(quiet>=15)reset();return null;}
            if(!capturing){
                System.arraycopy(frame,0,pre,next*FRAME,FRAME);next=(next+1)%12;preFrames=Math.min(12,preFrames+1);
                hot=h?hot+1:0;if(hot<2)return null;
                capturing=true;
                for(int i=0;i<preFrames;i++){int idx=(next-preFrames+i+12)%12;System.arraycopy(pre,idx*FRAME,pcm,size,FRAME);size+=FRAME;}
                return null;
            }
            System.arraycopy(frame,0,pcm,size,FRAME);size+=FRAME;quiet=h?0:quiet+1;
            if(size>=pcm.length&&quiet<15){reset();blocked=true;return null;}
            if(quiet<15)return null;
            short[] out=Arrays.copyOf(pcm,size);reset();return out;
        }
    }
}
