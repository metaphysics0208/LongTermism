package cn.wuji.ledger;

/** Run with java -ea after compiling alongside LaunchMotion.java. */
public final class LaunchMotionTest {
    public static void main(String[] args) {
        int[][] sizes={{320,568},{393,852},{1080,2400},{2400,1080},{1600,2560}};
        for(int[] size:sizes) for(int icon:new int[]{120,288}) {
            int width=size[0],height=size[1];
            float px=icon*(width>1000?3:1);
            float prev=0;
            assert LaunchMotion.scale(0,px,width,height)==px/1820f;
            assert LaunchMotion.mark(0)==255 && LaunchMotion.veil(0)==255;
            for(int frame=0;frame<=120;frame++){
                float t=frame/120f;
                float scale=LaunchMotion.scale(t,px,width,height);
                assert scale>0;
                if(t>.15f)assert scale>=prev;
                prev=scale;
                if(t>=.01f){
                    assert LaunchMotion.home(t)>=LaunchMotion.home(t-.01f);
                    assert LaunchMotion.mark(t)<=LaunchMotion.mark(t-.01f);
                    assert LaunchMotion.veil(t)<=LaunchMotion.veil(t-.01f);
                }
            }
            assert prev*209>width/2f && prev*252>height/2f;
            assert LaunchMotion.veil(1)==0 && LaunchMotion.mark(1)==0 && LaunchMotion.home(1)==1;
        }
        System.out.println("Launch geometry, opacity and endpoints passed on 10 configurations");
    }
}
