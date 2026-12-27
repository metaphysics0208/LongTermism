package cn.wuji.ledger;

import android.app.*;
import android.content.*;
import android.os.Build;
import android.content.pm.PackageManager;
import java.util.*;
import java.text.SimpleDateFormat;
import org.json.*;

public final class ExpiryReceiver extends BroadcastReceiver {
    private static final String CHANNEL="expiry";
    public void onReceive(Context context,Intent intent){schedule(context);}
    static synchronized void schedule(Context c) {
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        PendingIntent tick=PendingIntent.getBroadcast(c,42,new Intent(c,ExpiryReceiver.class),PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(tick);
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,"物品到期",NotificationManager.IMPORTANCE_DEFAULT));
        SharedPreferences store=c.getSharedPreferences("reminders",Context.MODE_PRIVATE);
        long now=System.currentTimeMillis(),next=Long.MAX_VALUE;
        boolean allowed=Build.VERSION.SDK_INT<33||c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;
        boolean privacy=c.getSharedPreferences("settings",Context.MODE_PRIVATE).getBoolean("lock",false);
        try {
            JSONArray reminders=new JSONArray(store.getString("list","[]"));
            SimpleDateFormat date=new SimpleDateFormat("yyyy-MM-dd",Locale.US);
            Set<String> sent=store.getStringSet("sent",Collections.emptySet());
            Set<String> keep=new HashSet<>();
            for(int i=0;i<reminders.length();i++){
                JSONObject r=reminders.getJSONObject(i);
                String id=r.getString("id"),expires=r.getString("date");
                int before=r.getInt("before");
                String key=id+":"+expires+":"+before;
                if(sent.contains(key)){keep.add(key);continue;}
                Calendar at=Calendar.getInstance();
                at.setTime(date.parse(expires));
                at.add(Calendar.DATE,1);
                if(at.getTimeInMillis()<=now)continue;
                at.add(Calendar.DATE,-before-1);
                at.set(Calendar.HOUR_OF_DAY,9);
                if(at.getTimeInMillis()>now){next=Math.min(next,at.getTimeInMillis());continue;}
                if(!allowed||!manager.areNotificationsEnabled())continue;
                PendingIntent launch=PendingIntent.getActivity(c,1,new Intent(c,MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
                Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.notice)
                    .setVisibility(Notification.VISIBILITY_PRIVATE).setContentTitle("LongTermism · 到期提醒")
                    .setContentText(privacy?"有物品即将到期，请打开LongTermism查看":r.getString("name")+" 将于 "+expires+" 到期")
                    .setContentIntent(launch).setAutoCancel(true).build();
                manager.notify(id,1,n);
                keep.add(key);
            }
            store.edit().putStringSet("sent",keep).apply();
        } catch(Exception e){android.util.Log.w("WuJi","Unable to schedule reminders",e);}
        if(next!=Long.MAX_VALUE)alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next,tick);
    }
}
