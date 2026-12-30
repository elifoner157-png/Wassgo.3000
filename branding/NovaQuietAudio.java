package com.wassgo.mobile;
import java.util.Arrays;
// Full-window spectral subtraction; calibration waveform is not retained.
public final class NovaQuietAudio {
    private static final int N=512,H=256;
    private static final double[] W=new double[N];
    static {for(int i=0;i<N;i++)W[i]=.5-.5*Math.cos(2*Math.PI*i/N);}
    public static final class Profile {
        private final double[] power;
        private Profile(double[] p){power=p;}
    }
    public static final class Result {
        public final NovaWhisperInput.Prepared input;public final double snrDb;
        Result(NovaWhisperInput.Prepared i,double s){input=i;snrDb=s;}
    }
    private static void fft(double[] r,double[] im,boolean inverse){
        for(int i=1,j=0;i<N;i++){
            int bit=N>>1;for(;(j&bit)!=0;bit>>=1)j^=bit;j^=bit;
            if(i<j){double t=r[i];r[i]=r[j];r[j]=t;t=im[i];im[i]=im[j];im[j]=t;}
        }
        for(int len=2;len<=N;len*=2){
            double angle=(inverse?2:-2)*Math.PI/len,cr=Math.cos(angle),ci=Math.sin(angle);
            for(int i=0;i<N;i+=len){
                double a=1,b=0;
                for(int j=0;j<len/2;j++){
                    int k=i+j,l=k+len/2;double x=a*r[l]-b*im[l],y=a*im[l]+b*r[l];
                    r[l]=r[k]-x;im[l]=im[k]-y;r[k]+=x;im[k]+=y;
                    double t=a*cr-b*ci;b=a*ci+b*cr;a=t;
                }
            }
        }
        if(inverse)for(int i=0;i<N;i++){r[i]/=N;im[i]/=N;}
    }
    public static Profile calibrate(short[] pcm){
        if(pcm==null||pcm.length<8000)throw new IllegalArgumentException("ambient");
        double[] p=new double[N],r=new double[N],im=new double[N];int count=0;
        for(int start=0;start+N<=pcm.length;start+=H){
            for(int i=0;i<N;i++){r[i]=pcm[start+i]/32768.0*W[i];im[i]=0;}
            fft(r,im,false);for(int i=0;i<N;i++)p[i]+=r[i]*r[i]+im[i]*im[i];count++;
        }
        for(int i=0;i<N;i++)p[i]/=count;
        Arrays.fill(r,0);Arrays.fill(im,0);return new Profile(p);
    }
    public static Result prepare(short[] pcm,Profile profile){
        if(pcm==null||pcm.length<1600||pcm.length>48000||profile==null)return new Result(null,-96);
        double[] out=new double[pcm.length],norm=new double[pcm.length],r=new double[N],im=new double[N];
        double noise=0;for(double p:profile.power)noise+=p;
        double[] ratios=new double[(pcm.length+H-1)/H+1];int frames=0;
        for(int start=-H;start<pcm.length;start+=H){
            for(int i=0;i<N;i++){int at=start+i;r[i]=at>=0&&at<pcm.length?pcm[at]/32768.0*W[i]:0;im[i]=0;}
            fft(r,im,false);double total=0;
            for(int i=0;i<N;i++){
                double power=r[i]*r[i]+im[i]*im[i];total+=power;
                double gain=Math.sqrt(Math.max(.04,1-1.35*profile.power[i]/Math.max(power,1e-12)));
                r[i]*=gain;im[i]*=gain;
            }
            ratios[frames++]=10*Math.log10(Math.max(1e-9,total/Math.max(noise,1e-9)));
            fft(r,im,true);
            for(int i=0;i<N;i++){int at=start+i;if(at>=0&&at<pcm.length){out[at]+=r[i]*W[i];norm[at]+=W[i]*W[i];}}
        }
        Arrays.sort(ratios,0,frames);double snr=ratios[Math.max(0,(int)(frames*.90)-1)];
        short[] clean=new short[pcm.length];
        for(int i=0;i<clean.length;i++)clean[i]=(short)Math.round(Math.max(-32768,Math.min(32767,out[i]/Math.max(norm[i],1e-9)*32768)));
        NovaWhisperInput.Prepared result=NovaWhisperInput.prepare(clean,true);
        Arrays.fill(clean,(short)0);Arrays.fill(out,0);Arrays.fill(r,0);Arrays.fill(im,0);
        return new Result(result,snr);
    }
}
