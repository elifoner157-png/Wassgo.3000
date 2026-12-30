package com.wassgo.mobile;

import java.util.*;

// RAM-only, speaker-enrolled acoustic template classifier. Not a text ASR model.
// Relative log-mel features are insensitive to overall recording gain; DTW
// handles modest differences in utterance speed. Unknown sounds are rejected.
public final class NovaKeywordModel {
    public static final int RATE=16000, FRAME=400, HOP=160, FFT=512, BANDS=20, EXAMPLES=3;
    private static final String[] LABELS={"ac","kapat","oku","other"};
    private final Map<String,List<float[][]>> templates=new LinkedHashMap<>();
    public NovaKeywordModel(){for(String label:LABELS)templates.put(label,new ArrayList<>());}
    public int count(String label){List<float[][]> l=templates.get(label);return l==null?0:l.size();}
    public boolean ready(){return count("other")==EXAMPLES&&(count("ac")==EXAMPLES||count("kapat")==EXAMPLES||count("oku")==EXAMPLES);}
    public boolean enroll(String label,short[] pcm){
        List<float[][]> l=templates.get(label);if(l==null||l.size()>=EXAMPLES)return false;
        float[][] f=features(pcm);if(f.length<10)return false;
        l.add(f);return true;
    }
    public void clear(){for(List<float[][]> l:templates.values())l.clear();}
    public static final class Prediction {
        public final String label; public final double distance,limit;
        Prediction(String label,double distance,double limit){this.label=label;this.distance=distance;this.limit=limit;}
    }
    public Prediction predict(short[] pcm){
        if(!ready())return new Prediction("",-1,-1);
        float[][] v=features(pcm);if(v.length<10)return new Prediction("",-1,-1);
        String best="";double bestD=Double.POSITIVE_INFINITY,second=Double.POSITIVE_INFINITY,limit=0;
        for(Map.Entry<String,List<float[][]>> e:templates.entrySet()){
            List<float[][]> l=e.getValue();if(l.size()!=EXAMPLES)continue;
            double[] d=new double[EXAMPLES];for(int i=0;i<EXAMPLES;i++)d[i]=distance(v,l.get(i));Arrays.sort(d);
            // Require two of three examples, never just a single nearest match.
            double score=e.getKey().equals("other")?d[0]:d[1];
            if(score<bestD){second=bestD;bestD=score;best=e.getKey();limit=threshold(l);}
            else second=Math.min(second,score);
        }
        boolean accepted=!best.equals("other")&&!best.isEmpty()&&Double.isFinite(bestD)&&bestD<=limit&&second>=bestD*1.25+0.04;
        return new Prediction(accepted?best:"",Double.isFinite(bestD)?bestD:-1,limit);
    }
    private static double threshold(List<float[][]> samples){
        double[] nearest=new double[EXAMPLES];
        for(int i=0;i<EXAMPLES;i++){nearest[i]=Double.POSITIVE_INFINITY;for(int j=0;j<EXAMPLES;j++)if(i!=j)nearest[i]=Math.min(nearest[i],distance(samples.get(i),samples.get(j)));}
        Arrays.sort(nearest);
        // Cap acceptance even if examples are poorly matched. These are
        // experimental distances, not confidence probabilities.
        return Math.max(.12,Math.min(.85,nearest[1]*1.6+.10));
    }
    static float[][] features(short[] pcm){
        if(pcm==null||pcm.length<1600||pcm.length>48000)return new float[0][];
        int peak=0;for(short x:pcm)peak=Math.max(peak,Math.abs((int)x));if(peak<5)return new float[0][];
        int n=1+(pcm.length-FRAME)/HOP;
        float[][] out=new float[n][BANDS];double[] r=new double[FFT],im=new double[FFT],powers=new double[FFT/2+1];
        int[] edge=new int[BANDS+2];double m0=mel(120),m1=mel(7600);
        for(int j=0;j<edge.length;j++)edge[j]=Math.min(FFT/2,(int)Math.floor((FFT+1)*hz(m0+(m1-m0)*j/(BANDS+1))/RATE));
        for(int t=0;t<n;t++){
            Arrays.fill(r,0);Arrays.fill(im,0);
            for(int k=0;k<FRAME;k++){int at=t*HOP+k;double prev=at>0?pcm[at-1]:0;double x=(pcm[at]-.95*prev)/peak;r[k]=x*(.54-.46*Math.cos(2*Math.PI*k/(FRAME-1)));}
            fft(r,im);for(int k=0;k<powers.length;k++)powers[k]=r[k]*r[k]+im[k]*im[k];
            double[] energies=new double[BANDS];double max=1e-12;
            for(int j=0;j<BANDS;j++){int a=edge[j],b=Math.max(a+1,edge[j+1]),c=Math.max(b+1,edge[j+2]);double sum=0;
                for(int k=a;k<b&&k<powers.length;k++)sum+=powers[k]*(k-a)/(b-a);
                for(int k=b;k<c&&k<powers.length;k++)sum+=powers[k]*(c-k)/(c-b);
                energies[j]=sum;max=Math.max(max,sum);}
            // Relative spectral shape, not absolute loudness.
            double mean=0;for(int j=0;j<BANDS;j++){energies[j]=Math.log(Math.max(max*1e-3,energies[j])/max);mean+=energies[j];}
            mean/=BANDS;for(int j=0;j<BANDS;j++)out[t][j]=(float)((energies[j]-mean)/4.0);
        }
        return out;
    }
    private static double mel(double f){return 2595*Math.log10(1+f/700);}
    private static double hz(double m){return 700*(Math.pow(10,m/2595)-1);}
    private static void fft(double[] r,double[] im){
        int n=r.length;for(int i=1,j=0;i<n;i++){int bit=n>>1;for(; (j&bit)!=0;bit>>=1)j^=bit;j^=bit;if(i<j){double a=r[i];r[i]=r[j];r[j]=a;}}
        for(int len=2;len<=n;len*=2){double ang=-2*Math.PI/len,cr=Math.cos(ang),ci=Math.sin(ang);for(int i=0;i<n;i+=len){double wr=1,wi=0;for(int j=0;j<len/2;j++){
            int a=i+j,b=a+len/2;double vr=r[b]*wr-im[b]*wi,vi=r[b]*wi+im[b]*wr;double ar=r[a],ai=im[a];r[a]=ar+vr;im[a]=ai+vi;r[b]=ar-vr;im[b]=ai-vi;double x=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=x;
        }}}
    }
    static double distance(float[][] a,float[][] b){
        int n=a.length,m=b.length;if(n==0||m==0||n>m*2.5||m>n*2.5)return Double.POSITIVE_INFINITY;
        double[] previous=new double[m+1],current=new double[m+1];Arrays.fill(previous,Double.POSITIVE_INFINITY);previous[0]=0;
        for(int i=1;i<=n;i++){Arrays.fill(current,Double.POSITIVE_INFINITY);
            int center=(int)Math.round((double)i*m/n),band=Math.max(10,Math.max(n,m)/3);
            for(int j=Math.max(1,center-band);j<=Math.min(m,center+band);j++){
                double cost=0;for(int k=0;k<BANDS;k++){double d=a[i-1][k]-b[j-1][k];cost+=d*d;}cost=Math.sqrt(cost/BANDS);
                current[j]=cost+Math.min(previous[j-1]*1.0,Math.min(previous[j]+.02,current[j-1]+.02));
            }double[] swap=previous;previous=current;current=swap;
        }
        return previous[m]/Math.max(n,m);
    }
}
