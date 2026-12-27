package cn.wuji.ledger;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.view.animation.LinearInterpolator;

import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;

@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private static final String ORIGIN="https://appassets.androidplatform.net/";
    private static final int OPEN=11,CAMERA=12,CREATE=13,SYNC=14,UNLOCK=15,ENABLE=16,DISABLE=17,NOTIFY=18;
    private final ExecutorService files=Executors.newSingleThreadExecutor();
    private WebView web;
    private PhotoLibrary photos;
    private LaunchView curtain;
    private volatile int topInset, bottomInset;
    private boolean awaitingFrame;
    private FrameLayout container;
    private SharedPreferences prefs;
    private boolean lockedOut,checking,external;
    private Button retry;
    private ValueCallback<Uri[]> chooser;
    private Uri syncUri;
    private String incoming;
    private int cursor;
    private StringBuilder outgoing;
    private String filename,mime;
    private final Bridge bridge=new Bridge();

    @Override @SuppressLint("SetJavaScriptEnabled")
    public void onCreate(Bundle saved){
        super.onCreate(saved);
        prefs=getSharedPreferences("settings",MODE_PRIVATE);
        lockedOut=bridge.locked();
        container=new FrameLayout(this);
        web=new WebView(this);
        photos=new PhotoLibrary(this,web,files);
        container.addView(web,new FrameLayout.LayoutParams(-1,-1));
        curtain=new LaunchView(this);
        if(Build.VERSION.SDK_INT>=31)getSplashScreen().setOnExitAnimationListener(splash->{
            if(curtain!=null)curtain.matchIcon(splash.getIconView());
            splash.remove();
        });
        container.addView(curtain,new FrameLayout.LayoutParams(-1,-1));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        if(lockedOut)web.setVisibility(View.INVISIBLE);
        setContentView(container);
        if(Build.VERSION.SDK_INT>=29){
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets sys=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
                int ime=insets.getInsets(WindowInsets.Type.ime()).bottom;
                int bottom=ime>sys.bottom?0:sys.bottom;
                v.setPadding(sys.left,0,sys.right,ime);
                if(sys.top!=topInset||bottomInset!=bottom){
                    topInset=sys.top;bottomInset=bottom;
                    web.evaluateJavascript("window.updateInsets && updateInsets()",null);
                }
                return WindowInsets.CONSUMED;
            });
            container.requestApplyInsets();
        }
        applyPrivacy();
        
        applyColors(prefs.getBoolean("dark",true),false);
        WebSettings s=web.getSettings();
        if(Build.VERSION.SDK_INT>=33)s.setAlgorithmicDarkeningAllowed(false);
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                String url=request.getUrl().toString();
                if(url.startsWith(ORIGIN)){
                    String path=url.substring(ORIGIN.length());
                    if(path.matches("(thumb|photo)/[0-9]+-[0-9]+")){
                        WebResourceResponse response=photos.stream(path);
                        if(response!=null)return response;
                    }
                    if(path.matches("((licenses|objects)/)?[A-Za-z0-9_\\.\\-]+")&&!path.contains("..")){
                        String type=path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":
                            path.endsWith(".webp")?"image/webp":path.endsWith(".html")?"text/html":path.endsWith(".svg")?"image/svg+xml":
                            path.endsWith(".wasm")?"application/wasm":path.endsWith(".txt")?"text/plain":"application/octet-stream";
                        try {
                            return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,getAssets().open(path));
                        }catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","UTF-8",404,"Not found",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(chooser!=null)chooser.onReceiveValue(null);
                chooser=cb;
                boolean camera=params.isCaptureEnabled();
                Intent intent;
                if(camera){
                    try(FileOutputStream clear=new FileOutputStream(PhotoProvider.file(MainActivity.this))){clear.flush();}
                    catch(IOException e){completeChooser(null);return true;}
                    intent=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                    intent.putExtra(MediaStore.EXTRA_OUTPUT,PhotoProvider.URI);
                    intent.setClipData(ClipData.newRawUri("capture",PhotoProvider.URI));
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                }else{
                    boolean img=false;
                    for(String t:params.getAcceptTypes())if(t.startsWith("image/"))img=true;
                    intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(img?"image/*":"*/*");
                }
                if(!launch(intent,camera?CAMERA:OPEN))completeChooser(null);
                return true;
            }
        });
        web.addJavascriptInterface(bridge,"WuJi");
        web.loadUrl(ORIGIN+"index.html");
        web.postDelayed(()->{
            if(curtain!=null&&!lockedOut&&!isDestroyed()&&!awaitingFrame){
                retry=new Button(this);
                retry.setText("轻触重试");
                retry.setOnClickListener(v->{web.reload();retry.setVisibility(View.GONE);});
                FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER);
                lp.topMargin=(int)(140*getResources().getDisplayMetrics().density);
                container.addView(retry,lp);
            }
        },12000);
    }
    private void completeChooser(Uri uri){
        if(chooser!=null)chooser.onReceiveValue(uri==null?null:new Uri[]{uri});
        chooser=null;
    }
    private void applyColors(boolean dark,boolean home){
        int background=Color.parseColor(dark?"#000000":"#FFFFFF");
        web.setBackgroundColor(background);
        container.setBackgroundColor(background);
        Window window=getWindow();
        int bar=Build.VERSION.SDK_INT>=30?Color.TRANSPARENT:background;
        window.setStatusBarColor(bar);
        window.setNavigationBarColor(bar);
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=window.getInsetsController();
            int flags=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if(c!=null)c.setSystemBarsAppearance(dark?0:flags,flags);
        }else window.getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }
    // Keep the native launch artwork until Chromium has committed the real first frame.
    private void reveal(){
        if(curtain==null||lockedOut||awaitingFrame||isDestroyed())return;
        awaitingFrame=true;
        if(retry!=null)container.removeView(retry);
        web.postVisualStateCallback(1,new WebView.VisualStateCallback(){
            public void onComplete(long requestId){
                if(isDestroyed()||curtain==null)return;
                if(lockedOut){awaitingFrame=false;return;}
                final LaunchView cover=curtain;
                if(!prefs.getBoolean("motion",true)||!ValueAnimator.areAnimatorsEnabled()){
                    container.removeView(cover);
                    curtain=null;
                    return;
                }
                ValueAnimator animation=ValueAnimator.ofFloat(0f,1f);
                animation.setDuration(LaunchMotion.DURATION_MS);
                animation.setInterpolator(new LinearInterpolator());
                animation.addUpdateListener(anim->{
                    float t=anim.getAnimatedFraction();
                    float scale=LaunchMotion.home(t);
                    web.setScaleX(scale);
                    web.setScaleY(scale);
                    cover.advance(t);
                });
                animation.addListener(new AnimatorListenerAdapter(){
                    @Override public void onAnimationEnd(Animator animator){
                        web.setScaleX(1f);
                        web.setScaleY(1f);
                        container.removeView(cover);
                        curtain=null;
                    }
                });
                animation.start();
            }
        });
    }
    private void applyPrivacy(){
        if(bridge.secure()||bridge.locked())getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
    public void onBackPressed(){
        if(lockedOut){finish();return;}
        web.evaluateJavascript("typeof androidBack==='function' && androidBack()",r->{if(!"true".equals(r))moveTaskToBack(true);});
    }
    protected void onStop(){
        super.onStop();
        if(bridge.locked()&&!checking&&!external){lockedOut=true;web.setVisibility(View.INVISIBLE);}
    }
    protected void onResume(){
        super.onResume();
        if(lockedOut&&!checking)authenticate(UNLOCK);
    }
    private void authenticate(int code){
        KeyguardManager manager=getSystemService(KeyguardManager.class);
        Intent intent=manager.createConfirmDeviceCredentialIntent("LongTermism","请验证手机锁屏凭据");
        if(intent==null){
            message("请先在系统中设置锁屏密码");
            if(code==UNLOCK)finish();
            return;
        }
        checking=true;
        if(!launch(intent,code)){checking=false;if(code==UNLOCK)finish();}
    }
    private void message(String info){
        runOnUiThread(()->Toast.makeText(this,info,Toast.LENGTH_LONG).show());
    }
    private boolean launch(Intent i,int request){
        try{external=true;startActivityForResult(i,request);return true;}
        catch(RuntimeException e){external=false;message("系统中未找到可用的处理程序");return false;}
    }
    protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        external=false;
        boolean ok=result==RESULT_OK;
        Uri uri=ok&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        switch(code){
            case UNLOCK:case ENABLE:case DISABLE:
                checking=false;
                if(!ok){if(code==UNLOCK)finish();break;}
                if(code!=UNLOCK)prefs.edit().putBoolean("lock",code==ENABLE).apply();
                lockedOut=false;web.setVisibility(View.VISIBLE);applyPrivacy();
                web.evaluateJavascript("window.firstFrameReady === true",v->{if("true".equals(v))reveal();});break;
            case CAMERA:
                revokeUriPermission(PhotoProvider.URI,Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                completeChooser(ok&&PhotoProvider.file(this).length()>0?PhotoProvider.URI:null);break;
            case OPEN:completeChooser(uri);break;
            case CREATE:
                if(uri!=null)writeFile(uri,false);
                else outgoing=null;
                break;
            case SYNC:
                if(uri!=null){
                    if((data.getFlags()&Intent.FLAG_GRANT_WRITE_URI_PERMISSION)==0){message("此文件为只读，请选择可写的备份文件");break;}
                    syncUri=uri;readSync(uri);
                }
                break;
        }
    }
    public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(code,permissions,grants);
        if(code==PhotoLibrary.PERMISSION)photos.permissionResult();
        if(code==NOTIFY){
            if(grants.length==0||grants[0]!=PackageManager.PERMISSION_GRANTED)message("通知未获授权，暂时无法发送到期提醒");
            else ExpiryReceiver.schedule(this);
        }
    }
    private void readSync(Uri uri){
        files.execute(()->{
            try(Reader reader=new InputStreamReader(getContentResolver().openInputStream(uri),StandardCharsets.UTF_8)){
                StringBuilder text=new StringBuilder();
                char[] buf=new char[16384];int length;
                while((length=reader.read(buf))!=-1){
                    if(text.length()+length>128*1024*1024)throw new IOException("File too large");
                    text.append(buf,0,length);
                }
                synchronized(bridge){incoming=text.toString();cursor=0;}
                runOnUiThread(()->{if(!isDestroyed())web.evaluateJavascript("syncReady()",null);});
            }catch(Exception e){message("无法读取同步文件，请检查大小或存储权限");}
        });
    }
    private void writeFile(Uri uri,boolean sync){
        StringBuilder text=outgoing;outgoing=null;
        if(uri==null||text==null){message("未保存文件，请重试");return;}
        files.execute(()->{
            try{
                try(Writer w=new OutputStreamWriter(getContentResolver().openOutputStream(uri,"wt"),StandardCharsets.UTF_8)){w.append(text);}
                message(sync?"已同步至所选文件":"文件已导出");
            }catch(Exception e){message("写入失败，本机清单仍在，请重新导出备份");}
        });
    }
    private final class Bridge {
        @JavascriptInterface public void album(boolean renew){runOnUiThread(()->photos.open(renew));}
        @JavascriptInterface public void closeAlbum(){runOnUiThread(()->photos.close());}
        @JavascriptInterface public void appSettings(){
            runOnUiThread(()->launch(new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())),57));
        }
        @JavascriptInterface public int topInset(){return topInset;}
        @JavascriptInterface public int bottomInset(){return bottomInset;}
        @JavascriptInterface public void tick(boolean light){runOnUiThread(()->web.performHapticFeedback(light?HapticFeedbackConstants.CLOCK_TICK:HapticFeedbackConstants.KEYBOARD_TAP));}
        @JavascriptInterface public void motion(boolean on){prefs.edit().putBoolean("motion",on).apply();}
        @JavascriptInterface public void ready(){runOnUiThread(()->reveal());}
        @JavascriptInterface public void colors(boolean dark,boolean home){
            if(prefs.getBoolean("dark",!dark)!=dark)prefs.edit().putBoolean("dark",dark).apply();
            runOnUiThread(()->applyColors(dark,home));
        }
        @JavascriptInterface public boolean secure(){return prefs.getBoolean("secure",false);}
        @JavascriptInterface public boolean locked(){return prefs.getBoolean("lock",false);}
        @JavascriptInterface public void security(String key,boolean value){
            runOnUiThread(()->{
                if(key.equals("secure")){prefs.edit().putBoolean(key,value).apply();applyPrivacy();}
                if(key.equals("lock"))authenticate(value?ENABLE:DISABLE);
            });
        }
        @JavascriptInterface public void share(String text){
            runOnUiThread(()->{
                Intent i=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text);
                launch(Intent.createChooser(i,"分享"),19);
            });
        }
        @JavascriptInterface public void startFile(String name,String type){
            outgoing=new StringBuilder();filename=name;mime=type;
        }
        @JavascriptInterface public void chunk(String part){if(outgoing!=null)outgoing.append(part);}
        @JavascriptInterface public void finishFile(boolean sync){
            runOnUiThread(()->{
                if(sync)writeFile(syncUri,true);
                else launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE,filename),CREATE);
            });
        }
        @JavascriptInterface public void pickSync(){
            runOnUiThread(()->launch(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*").addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION),SYNC));
        }
        @JavascriptInterface public synchronized String readChunk(){
            if(incoming==null)return "";
            if(cursor==incoming.length()){incoming=null;return "";}
            int end=Math.min(incoming.length(),cursor+65536);
            if(end<incoming.length()&&Character.isHighSurrogate(incoming.charAt(end-1)))end--;
            String part=incoming.substring(cursor,end);cursor=end;return part;
        }
        @JavascriptInterface public void reminders(String json){
            getSharedPreferences("reminders",MODE_PRIVATE).edit().putString("list",json).apply();
            ExpiryReceiver.schedule(MainActivity.this);
        }
        @JavascriptInterface public void notifyPermission(){
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
                runOnUiThread(()->requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTIFY));
            }
        }
    }
    @Override protected void onDestroy(){
        completeChooser(null);
        photos.close();files.shutdown();
        web.removeJavascriptInterface("WuJi");
        container.removeAllViews();web.destroy();
        super.onDestroy();
    }
}
