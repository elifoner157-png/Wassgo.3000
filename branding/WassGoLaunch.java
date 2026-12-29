package com.wassgo.mobile;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

/** One continuous native opening, drawn over the loading WebView. */
final class WassGoLaunch extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Bitmap emblem;
    private final Bitmap wordmark;
    private long firstFrame = -1;
    private final boolean reduceMotion;
    private final Runnable dismiss = () -> {
        if (getParent() instanceof ViewGroup) ((ViewGroup)getParent()).removeView(this);
    };

    private static boolean shownInProcess;

    static synchronized void show(Activity activity) {
        if (shownInProcess) return;
        shownInProcess = true;
        WassGoLaunch launch = new WassGoLaunch(activity);
        activity.addContentView(launch, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        launch.postDelayed(launch.dismiss, 4200L);
    }

    private WassGoLaunch(Activity activity) {
        super(activity);
        emblem = BitmapFactory.decodeResource(getResources(), R.drawable.wassgo_launch_emblem);
        wordmark = BitmapFactory.decodeResource(getResources(), R.drawable.wassgo_launch_wordmark);
        reduceMotion = Build.VERSION.SDK_INT >= 26 && !ValueAnimator.areAnimatorsEnabled();
        setClickable(true);
        setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        setLayerType(View.LAYER_TYPE_HARDWARE, null);
    }

    private static float clamp(float v) { return Math.max(0f, Math.min(1f, v)); }
    private static float ease(float v) {
        v=clamp(v); return v*v*(3f-2f*v);
    }
    private void image(Canvas c, Bitmap bitmap, float x, float y, float w, float h, int alpha) {
        if(bitmap==null)return;
        paint.setStyle(Paint.Style.FILL);
        paint.setAlpha(alpha);
        c.drawBitmap(bitmap, null, new RectF(x,y,x+w,y+h), paint);
        paint.setAlpha(255);
    }

    @Override protected void onDraw(Canvas c) {
        if(firstFrame<0) firstFrame=SystemClock.uptimeMillis();
        float t=(SystemClock.uptimeMillis()-firstFrame)/1000f;
        final float end=reduceMotion?1.4f:3.05f;
        if(t>=end){ post(dismiss); return; }
        float fade=1f-ease((t-(end-.35f))/.35f);
        int a=(int)(255f*fade);
        int layer=c.saveLayerAlpha(0,0,getWidth(),getHeight(),a);
        c.drawColor(Color.BLACK);
        float density=getResources().getDisplayMetrics().density;
        float w=Math.min(getWidth()*.81f,Math.min(450f*density,getHeight()*.94f));
        float intro=reduceMotion?1f:ease(t/.65f);
        float iw=w*(.62f+.38f*intro);
        float ih=iw*374f/558f;
        float gap=Math.min(38f*density,getWidth()*.065f);
        float ww=w*.955f, wh=ww*109f/533f;
        float centerY=getHeight()/2f-(gap+wh)*.5f*intro;
        float left=(getWidth()-iw)/2f, top=centerY-ih/2f;
        // The emblem is present on the very first frame. Light appears later.
        if(!reduceMotion && t>=1.65f) {
            float glow=ease((t-1.65f)/.3f)*(1f-ease((t-2.55f)/.35f));
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(Math.max(1f,density*.65f));
            for(int i=0;i<2;i++){
                c.save();
                c.rotate((i==0?-25f:25f)+(t-1.65f)*(i==0?85f:-85f),getWidth()/2f,centerY);
                paint.setColor(i==0?Color.rgb(134,228,255):Color.rgb(237,197,137));
                paint.setAlpha((int)(145f*glow));
                c.drawOval(new RectF(getWidth()/2f-iw*.55f,centerY-ih*.125f,getWidth()/2f+iw*.55f,centerY+ih*.125f),paint);
                c.restore();
            }
            paint.setStyle(Paint.Style.FILL);
            paint.setAlpha(255);
        }
        image(c,emblem,left,top,iw,ih,255);
        float wordAlpha=reduceMotion?1f:ease((t-.3f)/.45f);
        image(c,wordmark,(getWidth()-ww)/2f,centerY+ih/2f+gap,ww,wh,(int)(wordAlpha*255f));
        c.restoreToCount(layer);
        postInvalidateOnAnimation();
    }

    @Override protected void onDetachedFromWindow() {
        removeCallbacks(dismiss);
        super.onDetachedFromWindow();
    }
}

