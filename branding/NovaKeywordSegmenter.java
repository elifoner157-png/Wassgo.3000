package com.wassgo.mobile;
import java.util.Arrays;

// One fixed-size 20 ms mono PCM input frame at a time. A short pre-roll avoids
// cutting off the initial consonant, and an adaptive noise floor avoids a
// single absolute threshold. Nothing is written to disk.
public final class NovaKeywordSegmenter {
    public static final int FRAME=320;
    private final double[] initial=new double[50];
    private final short[][] pre=new short[5][FRAME];
    private final short[] utterance=new short[48000];
    private int calibration=0,preCount=0,preNext=0,hot=0,quiet=0,length=0,lastVoice=0,voiced=0;
    private boolean capturing=false,blocked=false;
    private double noise=-75,level=-96;
    public boolean calibrated(){return calibration>=initial.length;}
    public double level(){return level;}
    public double noise(){return noise;}
    public double threshold(){return Math.min(-18,Math.max(-87,noise+3));}
    public void resetUtterance(){capturing=false;blocked=false;hot=quiet=length=lastVoice=voiced=preCount=preNext=0;}
    public short[] accept(short[] frame){
        if(frame.length!=FRAME)throw new IllegalArgumentException("frame");
        double sum=0;for(short x:frame)sum+=(double)x*x;
        level=Math.max(-96,20*Math.log10(Math.max(0.5,Math.sqrt(sum/FRAME))/32768.0));
        if(!calibrated()){
            initial[calibration++]=level;
            if(calibrated()){Arrays.sort(initial);noise=Math.max(-90,initial[initial.length/2]);}
            return null;
        }
        boolean speech=level>=threshold();
        if(blocked){if(!speech){if(++quiet>=15)resetUtterance();}else quiet=0;return null;}
        if(!capturing){
            if(!speech)noise=Math.max(-90,Math.min(-25,noise*.99+level*.01));
            System.arraycopy(frame,0,pre[preNext],0,FRAME);preNext=(preNext+1)%pre.length;preCount=Math.min(pre.length,preCount+1);
            hot=speech?hot+1:0;
            if(hot>=2){capturing=true;length=0;voiced=hot;quiet=0;
                for(int i=0;i<preCount;i++){int idx=(preNext-preCount+i+pre.length)%pre.length;System.arraycopy(pre[idx],0,utterance,length,FRAME);length+=FRAME;}
                lastVoice=length;
            }return null;
        }
        if(length+FRAME<=utterance.length){System.arraycopy(frame,0,utterance,length,FRAME);length+=FRAME;}
        if(speech){quiet=0;voiced++;lastVoice=length;}else quiet++;
        if(quiet<15&&length<utterance.length)return null;
        int end=Math.min(length,lastVoice+FRAME*2);
        // Long uninterrupted noise/voice is ambiguous; refuse forced classification.
        short[] result=voiced>=4&&end>=1600&&length<utterance.length?Arrays.copyOf(utterance,end):null;
        boolean overlong=length>=utterance.length;resetUtterance();blocked=overlong;return result;
    }
}
