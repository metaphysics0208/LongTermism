package cn.wuji.ledger;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Build;
import android.view.View;

/** The background fades independently while the vector moves beyond the viewport. */
final class LaunchView extends View {
    private final Path logo = new Path();
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private float iconPx, progress;

    LaunchView(Context context) {
        super(context);
        iconPx = (Build.VERSION.SDK_INT >= 31 ? 288 : 120)*getResources().getDisplayMetrics().density;
        paint.setColor(Color.WHITE);
        for (float[] piece : LaunchMotion.PIECES) {
            logo.moveTo(piece[0],piece[1]);
            for (int i=2; i<piece.length; i+=2) logo.lineTo(piece[i],piece[i+1]);
            logo.close();
        }
        setClickable(true);
    }
    void matchIcon(View icon) {
        if (icon!=null && icon.getWidth()>0 && progress==0) {
            iconPx = icon.getWidth();
            invalidate();
        }
    }
    void advance(float t) {
        progress = t;
        invalidate();
    }
    @Override protected void onDraw(Canvas canvas) {
        canvas.drawColor(LaunchMotion.veil(progress)<<24);
        paint.setAlpha(LaunchMotion.mark(progress));
        float s = LaunchMotion.scale(progress,iconPx,getWidth(),getHeight());
        canvas.save();
        canvas.translate(getWidth()/2f,getHeight()/2f);
        canvas.scale(s,s);
        canvas.translate(-640,-640);
        canvas.drawPath(logo,paint);
        canvas.restore();
    }
}
