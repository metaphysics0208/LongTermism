package cn.wuji.ledger;

import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.util.Size;
import android.webkit.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

final class PhotoLibrary {
    static final int PERMISSION=55;
    private final Activity activity;
    private final WebView web;
    private final ExecutorService worker;
    private final Map<String,Uri> images=new ConcurrentHashMap<>();
    private final Semaphore limited=new Semaphore(3);
    private volatile int generation;
    private boolean opening;
    PhotoLibrary(Activity activity,WebView web,ExecutorService worker){
        this.activity=activity;this.web=web;this.worker=worker;
    }
    private boolean granted(String permission){
        return activity.checkSelfPermission(permission)==PackageManager.PERMISSION_GRANTED;
    }
    private String readPermission(){
        return Build.VERSION.SDK_INT>=33?"android.permission.READ_MEDIA_IMAGES":"android.permission.READ_EXTERNAL_STORAGE";
    }
    private boolean partial(){
        return Build.VERSION.SDK_INT>=34&&granted("android.permission.READ_MEDIA_VISUAL_USER_SELECTED")&&!granted(readPermission());
    }
    void open(boolean renew){
        opening=true;
        if(!renew&&(granted(readPermission())||partial()))query();
        else {
            String[] permissions=Build.VERSION.SDK_INT>=34?
                new String[]{readPermission(),"android.permission.READ_MEDIA_VISUAL_USER_SELECTED"}:new String[]{readPermission()};
            activity.requestPermissions(permissions,PERMISSION);
        }
    }
    void permissionResult(){
        if(!opening)return;
        if(granted(readPermission())||partial())query();
        else web.evaluateJavascript("albumResponse('denied',[],false)",null);
    }
    void close(){opening=false;generation++;images.clear();}
    private void query(){
        final int token=++generation;
        images.clear();
        worker.execute(()->{
            Uri uri=MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
            String[] columns={MediaStore.Images.Media._ID,MediaStore.Images.Media.BUCKET_DISPLAY_NAME};
            String sort=MediaStore.Images.Media.DATE_ADDED+" DESC, "+MediaStore.Images.Media._ID+" DESC";
            try(Cursor cursor=activity.getContentResolver().query(uri,columns,null,null,sort)){
                if(cursor==null)throw new IOException();
                JSONArray page=new JSONArray();
                int n=0;
                while(cursor.moveToNext()&&generation==token){
                    long id=cursor.getLong(0);
                    String key=token+"-"+id;
                    images.put(key,ContentUris.withAppendedId(uri,id));
                    page.put(new JSONArray().put(key).put(cursor.isNull(1)?"":cursor.getString(1)));
                    if(++n%250==0){deliver(token,"more",page);page=new JSONArray();}
                }
                deliver(token,"done",page);
            }catch(Exception ignored){deliver(token,"denied",new JSONArray());}
        });
    }
    private void deliver(int token,String mode,JSONArray page){
        final String script="albumResponse('"+mode+"',"+page.toString()+","+partial()+")";
        activity.runOnUiThread(()->{if(generation==token&&!activity.isDestroyed())web.evaluateJavascript(script,null);});
    }
    WebResourceResponse stream(String path){
        boolean thumbnail=path.startsWith("thumb/");
        String key=path.substring(path.indexOf('/')+1);
        Uri uri=images.get(key);
        if(uri==null)return null;
        ContentResolver resolver=activity.getContentResolver();
        try{
            if(!thumbnail)return new WebResourceResponse(resolver.getType(uri),null,resolver.openInputStream(uri));
            limited.acquire();
            try{
                if(!images.containsKey(key))return null;
                Bitmap bitmap;
                if(Build.VERSION.SDK_INT>=29){
                    bitmap=resolver.loadThumbnail(uri,new Size(300,300),null);
                }else{
                    bitmap=MediaStore.Images.Thumbnails.getThumbnail(resolver,ContentUris.parseId(uri),MediaStore.Images.Thumbnails.MINI_KIND,null);
                }
                if(bitmap==null)return null;
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.JPEG,82,out);bitmap.recycle();
                return new WebResourceResponse("image/jpeg",null,new ByteArrayInputStream(out.toByteArray()));
            }finally{limited.release();}
        }catch(Exception e){return null;}
    }
}
