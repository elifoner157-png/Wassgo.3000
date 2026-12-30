package com.wassgo.mobile;
public final class NovaWhisperInputTest {
    private static void check(boolean b,String message){if(!b)throw new AssertionError(message);}
    public static void main(String[] args){
        check(NovaWhisperInput.prepare(new short[8000],true)==null,"reject silence");
        check(NovaWhisperInput.prepare(new short[8],true)==null,"reject short");
        short[] weak=new short[6400],loud=new short[6400];
        for(int i=0;i<weak.length;i++){double v=Math.sin(i*.23);weak[i]=(short)(50*v);loud[i]=(short)(32000*v);}
        NovaWhisperInput.Prepared p=NovaWhisperInput.prepare(weak,true);
        check(p!=null&&p.gain>1&&p.gain<=20,"weak gain bounded");
        check(NovaWhisperInput.prepare(weak,false).gain==1,"raw comparison");
        NovaWhisperInput.Prepared q=NovaWhisperInput.prepare(loud,true);
        for(float x:q.samples)check(Math.abs(x)<=.97001&&Float.isFinite(x),"peak bounded");
        System.out.println("Whisper PCM processing checks PASS");
    }
}
