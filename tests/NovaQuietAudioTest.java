package com.wassgo.mobile;
import java.util.Random;
public final class NovaQuietAudioTest {
    static void check(boolean ok,String msg){if(!ok)throw new AssertionError(msg);}
    static double projection(float[] a,int start,int end,double hz){
        double x=0,y=0;for(int i=start;i<end;i++){double t=2*Math.PI*hz*i/16000;x+=a[i]*Math.cos(t);y+=a[i]*Math.sin(t);}return Math.hypot(x,y);
    }
    public static void main(String[] args){
        short[] ambient=new short[16000],sample=new short[38400];
        Random r=new Random(19);
        for(int i=0;i<ambient.length;i++)ambient[i]=(short)(180*Math.sin(2*Math.PI*500*i/16000)+r.nextGaussian()*25);
        for(int i=0;i<sample.length;i++)sample[i]=(short)(180*Math.sin(2*Math.PI*500*i/16000)+r.nextGaussian()*25+(i>8000&&i<24000?260*Math.sin(2*Math.PI*1500*i/16000):0));
        NovaQuietAudio.Profile p=NovaQuietAudio.calibrate(ambient);
        NovaQuietAudio.Result result=NovaQuietAudio.prepare(sample,p);
        NovaWhisperInput.Prepared old=NovaWhisperInput.prepare(sample,true);
        check(result.input!=null&&result.input.samples.length==sample.length,"length");
        for(float v:result.input.samples)check(Float.isFinite(v)&&Math.abs(v)<=.971,"bounded");
        double ratioOld=projection(old.samples,9000,23000,1500)/projection(old.samples,9000,23000,500);
        double ratioNew=projection(result.input.samples,9000,23000,1500)/projection(result.input.samples,9000,23000,500);
        check(ratioNew>ratioOld*1.4,"stationary tone suppression");
        check(NovaQuietAudio.prepare(new short[38400],p).input==null,"silence");
        check(NovaQuietAudio.prepare(ambient,p).snrDb<3,"stationary background confidence");
        System.out.println("Noise filter synthetic checks passed");
    }
}
