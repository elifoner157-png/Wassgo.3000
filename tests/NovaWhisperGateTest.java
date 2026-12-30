package com.wassgo.mobile;
import java.util.Arrays;
import java.util.Random;
public final class NovaWhisperGateTest {
    static void check(boolean b,String msg){if(!b)throw new AssertionError(msg);}
    static short[] noise(int len,int seed){short[] p=new short[len];Random r=new Random(seed);for(int i=0;i<len;i++)p[i]=(short)(r.nextGaussian()*28);return p;}
    static void burst(short[] p,int start,int len,double amplitude){
        for(int i=start;i<start+len;i++)p[i]+=(short)(amplitude*Math.sin(2*Math.PI*1300*i/16000));
    }
    public static void main(String[] args){
        NovaWhisperGate.Profile profile=NovaWhisperGate.calibrate(noise(16000,1));
        short[] silent=noise(38400,2);
        check(!NovaWhisperGate.assess(silent,profile).accepted(),"ambient rejected");
        short[] click=silent.clone();burst(click,3200,320,3000);
        check(!NovaWhisperGate.assess(click,profile).accepted(),"isolated click rejected");
        short[] weak=silent.clone();burst(weak,3200,3200,85);
        check(NovaWhisperGate.assess(weak,profile).accepted(),"weak sustained signal preserved");
        short[] constant=silent.clone();burst(constant,0,constant.length,300);
        check(!NovaWhisperGate.assess(constant,profile).accepted(),"continuous noise rejected");
        short[] clipped=weak.clone();Arrays.fill(clipped,0,1000,(short)32767);
        check(!NovaWhisperGate.assess(clipped,profile).accepted(),"clipping rejected");
        NovaWhisperGate.Collector collector=new NovaWhisperGate.Collector();
        short[] captured=null;int count=0;
        for(int i=0;i<weak.length;i+=320){short[] a=collector.accept(Arrays.copyOfRange(weak,i,i+320),profile);if(a!=null){captured=a;count++;}}
        check(count==1&&captured!=null&&NovaWhisperGate.assess(captured,profile).accepted(),"continuous collector completes once");
        check(captured.length>=3200+320*15,"pre/post preserved");
        collector.reset();count=0;
        for(int i=0;i<constant.length;i+=320){if(collector.accept(Arrays.copyOfRange(constant,i,i+320),profile)!=null)count++;}
        check(count==0,"overlong signal not forced into a command");
        System.out.println("Quiet gate synthetic tests passed (not actual speech accuracy)");
    }
}
