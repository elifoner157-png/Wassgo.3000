package com.wassgo.mobile;

import java.util.*;

// RAM-only, speaker-enrolled acoustic template classifier. Not a text ASR model.
// Relative log-mel features are insensitive to overall recording gain; DTW
// handles modest differences in utterance speed. Unknown sounds are rejected.
public final class NovaKeywordModel {
    public static final int RATE=16000, FRAME=400, HOP=160, FFT=512, BANDS=20, DIM=BANDS*2+1, EXAMPLES=3;
    private static final String[] LABELS={"ac","kapat","oku","other"};
    private final Map<String,List<float[][]>> templates=new LinkedHashMap<>();
    private final Map<String,Double> limits=new LinkedHashMap<>();
    public NovaKeywordModel(){for(String label:LABELS)templates.put(label,new ArrayList<>());}
    public int count(String label){List<float[][]> l=templates.get(label);return l==null?0:l.size();}
    public boolean ready(){return count("other")==EXAMPLES&&(count("ac")==EXAMPLES||count("kapat")==EXAMPLES||count("oku")==EXAMPLES);}
    public boolean enroll(String label,short[] pcm){
        List<float[][]> l=templates.get(label);if(l==null||l.size()>=EXAMPLES)return false;
        float[][] f=features(pcm);if(f.length<10)return false;
        l.add(f);if(l.size()==EXAMPLES&&!label.equals("other"))limits.put(label,threshold(l));return true;
    }
    public void clear(){for(List<float[][]> l:templates.values())l.clear();limits.clear();}
    public static final class Prediction {
        public final String label,candidate,reason;
        public final double distance,limit,secondExample,negativeDistance,otherCommandDistance;
        public final Map<String,Double> scores;
        Prediction(String label,String candidate,String reason,double distance,double limit,double secondExample,double negativeDistance,double otherCommandDistance,Map<String,Double> scores){
            this.label=label;this.candidate=candidate;this.reason=reason;this.distance=finite(distance);this.limit=finite(limit);
            this.secondExample=finite(secondExample);this.negativeDistance=finite(negativeDistance);this.otherCommandDistance=finite(otherCommandDistance);this.scores=scores;
        }
    }
    private static double finite(double d){return Double.isFinite(d)?d:-1;}
    private static double[] distances(float[][] v,List<float[][]> l){
        double[] ds=new double[l.size()];for(int i=0;i<l.size();i++)ds[i]=distance(v,l.get(i));Arrays.sort(ds);return ds;
    }
    private static double rank(double[] d){return d[0]*.60+d[1]*.40;}
    private static Prediction empty(String reason){return new Prediction("","",reason,-1,-1,-1,-1,-1,new LinkedHashMap<>());}
    public Prediction predict(short[] pcm){
        if(!ready())return empty("untrained");
        float[][] v=features(pcm);if(v.length<10)return empty("short");
        return compare(v);
    }
    private Prediction compare(float[][] v){
        String best="";double bestD=Double.POSITIVE_INFINITY,second=Double.POSITIVE_INFINITY,limit=-1,nearest=Double.POSITIVE_INFINITY,support=Double.POSITIVE_INFINITY;
        Map<String,Double> scores=new LinkedHashMap<>();
        // Negative examples are heterogeneous by design. A nearest unrelated
        // example is a veto, not a "command" with a meaningless class limit.
        double negative=distances(v,templates.get("other"))[0];scores.put("other",finite(negative));
        for(Map.Entry<String,List<float[][]>> e:templates.entrySet()){
            List<float[][]> l=e.getValue();if(e.getKey().equals("other")||l.size()!=EXAMPLES)continue;
            double[] d=distances(v,l);double score=rank(d);
            scores.put(e.getKey(),finite(score));
            if(score<bestD){second=bestD;bestD=score;best=e.getKey();limit=limits.get(e.getKey());nearest=d[0];support=d[1];}
            else second=Math.min(second,score);
        }
        String reason="";
        if(best.isEmpty()||!Double.isFinite(bestD))reason="no_candidate";
        else if(support>limit)reason="weak_support";
        else if(negative<=nearest)reason="negative_closer";
        else if(negative<Math.max(nearest*1.18+.018,bestD+.012))reason="negative_overlap";
        else if(second<bestD*1.18+.025)reason="command_overlap";
        return new Prediction(reason.isEmpty()?best:"",best,reason,bestD,limit,support,negative,second,scores);
    }
    private static double threshold(List<float[][]> samples){
        // Two supporting examples must be plausible. Use all three within-class
        // pair distances, with a robust median and a bounded allowance.
        double[] pairs={distance(samples.get(0),samples.get(1)),distance(samples.get(0),samples.get(2)),distance(samples.get(1),samples.get(2))};
        Arrays.sort(pairs);return Math.max(.12,Math.min(.85,pairs[1]*1.55+.065));
    }
    // Leave-one-out separation check: never count a sample as its own match.
    // This estimates enrollment overlap, not real-world recognition accuracy.
    public Map<String,Integer> trainingSeparation(){
        Map<String,Integer> result=new LinkedHashMap<>();if(!ready())return result;
        for(Map.Entry<String,List<float[][]>> e:templates.entrySet()){
            if(e.getKey().equals("other")||e.getValue().size()!=EXAMPLES)continue;
            int separated=0;
            for(int i=0;i<EXAMPLES;i++){
                float[][] v=e.getValue().get(i);List<float[][]> rest=new ArrayList<>(e.getValue());rest.remove(i);
                double[] own=distances(v,rest);double score=rank(own),negative=distances(v,templates.get("other"))[0];
                double competitor=Double.POSITIVE_INFINITY;
                for(Map.Entry<String,List<float[][]>> f:templates.entrySet())if(!f.getKey().equals(e.getKey())&&!f.getKey().equals("other")&&f.getValue().size()==EXAMPLES)competitor=Math.min(competitor,rank(distances(v,f.getValue())));
                if(own[1]<=limits.get(e.getKey())&&negative>=Math.max(own[0]*1.18+.018,score+.012)&&competitor>=score*1.18+.025)separated++;
            }
            result.put(e.getKey(),separated);
        }
        return result;
    }
    static float[][] features(short[] pcm){
        if(pcm==null||pcm.length<1600||pcm.length>48000)return new float[0][];
        int peak=0;for(short x:pcm)peak=Math.max(peak,Math.abs((int)x));if(peak<5)return new float[0][];
        int n=1+(pcm.length-FRAME)/HOP;
        double[][] bands=new double[n][BANDS];double[] level=new double[n],r=new double[FFT],im=new double[FFT],powers=new double[FFT/2+1];
        int[] edge=new int[BANDS+2];double m0=mel(120),m1=mel(7600);
        for(int j=0;j<edge.length;j++)edge[j]=Math.min(FFT/2,(int)Math.floor((FFT+1)*hz(m0+(m1-m0)*j/(BANDS+1))/RATE));
        for(int t=0;t<n;t++){
            Arrays.fill(r,0);Arrays.fill(im,0);double energy=0;
            for(int k=0;k<FRAME;k++){
                int at=t*HOP+k;double prev=at>0?pcm[at-1]:0;double x=(pcm[at]-.85*prev)/peak;
                double win=.54-.46*Math.cos(2*Math.PI*k/(FRAME-1));r[k]=x*win;energy+=(double)pcm[at]*pcm[at];
            }
            level[t]=10*Math.log10(Math.max(1e-12,energy/FRAME/(peak*(double)peak)));
            fft(r,im);for(int k=0;k<powers.length;k++)powers[k]=r[k]*r[k]+im[k]*im[k];
            for(int j=0;j<BANDS;j++){
                int a=edge[j],b=Math.max(a+1,edge[j+1]),c=Math.max(b+1,edge[j+2]);double sum=0;
                for(int k=a;k<b&&k<powers.length;k++)sum+=powers[k]*(k-a)/(b-a);
                for(int k=b;k<c&&k<powers.length;k++)sum+=powers[k]*(c-k)/(c-b);
                bands[t][j]=sum;
            }
        }
        double[] sorted=level.clone();Arrays.sort(sorted);double strong=sorted[(int)((n-1)*.90)],quiet=sorted[(int)((n-1)*.18)];
        // Training has padded frames and live segmentation has different
        // padding. Remove only low-energy edges in the same way for both.
        double cut=strong-23;
        boolean hasNoise=strong-quiet>=9;
        if(hasNoise)cut=Math.max(cut,quiet+2.5);
        int begin=0,end=n;
        while(begin<end&&level[begin]<cut)begin++;
        while(end>begin&&level[end-1]<cut)end--;
        begin=Math.max(0,begin-1);end=Math.min(n,end+1);if(end-begin<10)return new float[0][];
        double[] noise=new double[BANDS];int noiseCount=0;
        if(hasNoise){
            for(int i=0;i<n;i++)if(level[i]<=quiet+1.5){noiseCount++;for(int j=0;j<BANDS;j++)noise[j]+=bands[i][j];}
            if(noiseCount>0)for(int j=0;j<BANDS;j++)noise[j]/=noiseCount;
        }
        float[][] out=new float[end-begin][DIM];
        for(int i=begin;i<end;i++){
            double[] energies=bands[i];double max=1e-12;
            // Conservative spectral subtraction. Leave a fraction of each bin
            // so unvoiced consonants are not erased by the room estimate.
            for(int j=0;j<BANDS;j++){energies[j]=Math.max(energies[j]*.22,energies[j]-.65*noise[j]);max=Math.max(max,energies[j]);}
            double mean=0;
            for(int j=0;j<BANDS;j++){energies[j]=Math.log(Math.max(max*.004,energies[j])/max);mean+=energies[j];}
            mean/=BANDS;
            for(int j=0;j<BANDS;j++)out[i-begin][j]=(float)((energies[j]-mean)/4);
            out[i-begin][DIM-1]=(float)(Math.max(-24,Math.min(6,level[i]-strong))/24);
        }
        // Add spectral motion, which is useful for differentiating consonant
        // transitions without depending on a strong voiced fundamental.
        for(int i=0;i<out.length;i++)for(int j=0;j<BANDS;j++)out[i][BANDS+j]=(out[Math.min(out.length-1,i+2)][j]-out[Math.max(0,i-2)][j])*.5f;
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
        double[] previous=new double[m+1],current=new double[m+1];int[] previousSteps=new int[m+1],currentSteps=new int[m+1];Arrays.fill(previous,Double.POSITIVE_INFINITY);previous[0]=0;
        for(int i=1;i<=n;i++){Arrays.fill(current,Double.POSITIVE_INFINITY);Arrays.fill(currentSteps,0);
            int center=(int)Math.round((double)i*m/n),band=Math.max(10,Math.max(n,m)/3);
            for(int j=Math.max(1,center-band);j<=Math.min(m,center+band);j++){
                double shape=0,motion=0;for(int k=0;k<BANDS;k++){double d=a[i-1][k]-b[j-1][k];shape+=d*d;double delta=a[i-1][BANDS+k]-b[j-1][BANDS+k];motion+=delta*delta;}
                double energy=a[i-1][DIM-1]-b[j-1][DIM-1];double cost=Math.sqrt(.78*shape/BANDS+.17*motion/BANDS+.05*energy*energy);
                double best=previous[j-1];int steps=previousSteps[j-1];
                if(previous[j]+.035<best){best=previous[j]+.035;steps=previousSteps[j];}
                if(current[j-1]+.035<best){best=current[j-1]+.035;steps=currentSteps[j-1];}
                current[j]=cost+best;currentSteps[j]=steps+1;
            }double[] swap=previous;previous=current;current=swap;int[] stepSwap=previousSteps;previousSteps=currentSteps;currentSteps=stepSwap;
        }
        return previousSteps[m]>0?previous[m]/previousSteps[m]+.055*Math.abs(Math.log((double)n/m)):Double.POSITIVE_INFINITY;
    }
}
