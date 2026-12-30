package com.wassgo.mobile;
import java.util.*;
public final class NovaKeywordTest {
    private static void check(boolean b,String msg){if(!b)throw new AssertionError(msg);}
    private static short[] wave(int variant,int n,double amplitude,double freq){
        short[] a=new short[n];
        for(int i=0;i<n;i++){
            double t=i/16000.0,env=Math.min(1,Math.min(i,n-i-1)/300.0);
            double f=freq*(1+variant*.008);
            a[i]=(short)(amplitude*env*(.7*Math.sin(2*Math.PI*f*t)+.3*Math.sin(2*Math.PI*f*2.1*t)));
        }return a;
    }
    private static short[] pattern(int variant,int[] frequencies,double amp,int lead,int trail,double noise){
        int dur=1800+variant*50,n=lead+dur*frequencies.length+trail;
        short[] a=new short[n];Random random=new Random(7+variant);
        for(int i=0;i<n;i++){
            int j=i-lead;double x=noise*(random.nextDouble()*2-1);
            if(j>=0&&j<dur*frequencies.length){
                int k=j/dur,at=j%dur;double env=Math.min(1,Math.min(at,dur-at-1)/120.0);
                double t=at/16000.0,f=frequencies[k]*(1+.003*variant);
                x+=amp*env*(.68*Math.sin(2*Math.PI*f*t)+.32*Math.sin(2*Math.PI*f*1.8*t));
            }
            a[i]=(short)x;
        }return a;
    }
    public static void main(String[] args){
        NovaKeywordModel m=new NovaKeywordModel();
        check(!m.ready(),"untrained");check(!m.enroll("ac",new short[5000]),"silence cannot train");
        for(int i=0;i<3;i++){check(m.enroll("ac",wave(i,6600,800,500)),"ac enrollment");check(m.enroll("other",wave(i,6600,800,1800)),"other enrollment");}
        check(m.ready(),"trained one command and unknown");check(!m.enroll("ac",wave(0,6600,800,500)),"bounded sample count");
        NovaKeywordModel.Prediction p=m.predict(wave(1,6600,45,500));
        System.out.println("Weak same-class synthetic prediction: "+p.label+" distance "+p.distance+" limit "+p.limit);
        check(p.label.equals("ac"),"same acoustic pattern at low level");
        check(m.predict(wave(1,6600,60,1800)).label.isEmpty(),"negative class");
        check(m.predict(new short[6000]).label.isEmpty(),"silence reject");
        check(m.predict(wave(0,6600,100,3200)).label.isEmpty(),"unknown frequency reject");
        for(int i=0;i<3;i++)check(m.enroll("kapat",wave(i,6000,400,950)),"second command");
        check(m.predict(wave(1,6000,50,950)).label.equals("kapat"),"second command at low gain");
        m.clear();check(!m.ready()&&m.count("ac")==0,"clear samples");
        NovaKeywordSegmenter s=new NovaKeywordSegmenter();short[] quiet=new short[320];
        for(int i=0;i<50;i++)check(s.accept(quiet)==null,"calibration silence");
        check(s.calibrated(),"calibration done");check(s.noise()<=-85,"quiet floor");
        short[] result=null;short[] weak=wave(0,320,50,500);
        for(int i=0;i<20;i++)check(s.accept(weak)==null,"single segment until endpoint");
        for(int i=0;i<16;i++){short[] x=s.accept(quiet);if(x!=null)result=x;}
        check(result!=null&&result.length>=6000,"weak utterance segmented");
        for(int i=0;i<70;i++)check(s.accept(quiet)==null,"silence not utterance");
        s.resetUtterance();for(int i=0;i<200;i++)check(s.accept(weak)==null,"sustained signal not forced into command");
        NovaKeywordModel acoustic=new NovaKeywordModel();
        for(int i=0;i<3;i++){
            check(acoustic.enroll("ac",pattern(i,new int[]{400,800,1600},200,800+i*160,700,2)),"pattern positive");
            check(acoustic.enroll("other",pattern(i,new int[]{1600,800,400},200,600,700,2)),"pattern negative");
            check(acoustic.enroll("kapat",pattern(i,new int[]{400,1600,800},200,600,700,2)),"pattern competing command");
        }
        NovaKeywordModel.Prediction match=acoustic.predict(pattern(1,new int[]{400,800,1600},45,2000,1100,2));
        System.out.println("Padded weak temporal pattern: "+match.label+" reason "+match.reason+" candidate "+match.candidate+" scores "+match.scores);
        check(match.label.equals("ac"),"same temporal sequence despite padding and gain");
        check(match.scores.size()==3&&match.negativeDistance>=0&&match.secondExample>=0,"explicit candidate diagnostics");
        check(acoustic.predict(pattern(1,new int[]{1600,800,400},45,500,700,2)).label.isEmpty(),"negative sequence rejected");
        check(acoustic.predict(pattern(1,new int[]{400,1600,800},45,500,700,2)).label.equals("kapat"),"different temporal command");
        check(acoustic.trainingSeparation().get("ac")>=2,"leave-one-out positive separation");
        NovaKeywordModel collided=new NovaKeywordModel();
        for(int i=0;i<3;i++){short[] same=pattern(i,new int[]{400,800,1600},200,700,600,1);check(collided.enroll("ac",same),"collision positive");check(collided.enroll("other",same),"collision negative");}
        NovaKeywordModel.Prediction conflict=collided.predict(pattern(1,new int[]{400,800,1600},200,700,600,1));
        check(conflict.label.isEmpty()&&conflict.reason.startsWith("negative"),"same sound not accepted as command");
        check(collided.trainingSeparation().get("ac")==0,"overlap accurately reported");
        // Fixed capture completes on silence and on a signal far below an
        // ordinary VAD threshold. Validation, not start gating, explains failure.
        NovaKeywordSample f=new NovaKeywordSample();
        for(int i=0;i<NovaKeywordSample.FRAMES;i++)check(f.accept(quiet)==(i==NovaKeywordSample.FRAMES-1),"fixed silence duration");
        check(f.finish(-90).reason.equals("silence"),"silence explanation");f.reset();
        short[] low=wave(0,6400,24,500);
        for(int i=0;i<NovaKeywordSample.FRAMES;i++){
            short[] block=new short[320];
            if(i>=25&&i<45)System.arraycopy(low,(i-25)*320,block,0,320);
            check(f.accept(block)==(i==NovaKeywordSample.FRAMES-1),"fixed weak duration");
        }
        NovaKeywordSample.Result captured=f.finish(-85);
        check(captured.usable()&&captured.peakDb<-60,"fixed weak sample accepted");
        f.reset();
        for(int i=0;i<NovaKeywordSample.FRAMES;i++)f.accept(weak);
        check(f.finish(-85).reason.equals("noise"),"steady signal rejected");
        f.reset();check(f.finish(-85).reason.equals("incomplete"),"partial sample rejected");
        System.out.println("Personal keyword model and weak-signal segmenter synthetic tests PASS");
    }
}
