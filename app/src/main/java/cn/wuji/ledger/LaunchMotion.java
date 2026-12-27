package cn.wuji.ledger;

/** Geometry of the four pieces of longtermism.svg, in its 1280-unit viewport. */
final class LaunchMotion {
    static final int DURATION_MS = 550;
    static final float[][] PIECES = {
        {271,232,431,232,431,875,271,1051},
        {447,892,590,892,500,1051,303,1051},
        {616,892,813,892,746,1051,527,1051},
        {839,892,1009,892,1009,1051,773,1051}
    };
    private static float ease(float start, float end, float t) {
        float u = Math.max(0, Math.min(1, (t-start)/(end-start)));
        return u*u*(3-2*u);
    }
    static float scale(float t, float iconPx, int width, int height) {
        float initial = iconPx / 1820f; // launch_logo.xml includes the Android mask margins
        // Clear the screen even along the inner edges of the upright and the foot.
        float target = Math.max(initial*4, Math.max(width/418f, height/504f)*1.18f);
        float u = Math.max(0, (t-.13f)/.87f);
        float k = u*u;
        return initial*(1-.07f*ease(0,.13f,t)+1.25f*k) + (target-initial*2.18f)*k*k;
    }
    static int veil(float t) { return Math.round(255*(1-ease(.43f,.88f,t))); }
    static int mark(float t) { return Math.round(255*(1-ease(.64f,.96f,t))); }
    static float home(float t) { return .964f+.036f*ease(.37f,1,t); }
}
