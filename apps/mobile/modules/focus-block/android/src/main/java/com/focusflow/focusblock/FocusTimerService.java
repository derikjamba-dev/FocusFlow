package com.focusflow.focusblock;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import androidx.core.app.NotificationCompat;

public class FocusTimerService extends Service {

  public static final String CHANNEL_ID = "focusflow_timer";
  public static final int NOTIFICATION_ID = 4101;

  private static final String ACTION_START = "com.focusflow.focusblock.TIMER_START";
  private static final String ACTION_STOP = "com.focusflow.focusblock.TIMER_STOP";
  private static final String ACTION_END = "com.focusflow.focusblock.TIMER_END";

  private static final int ALARM_REQUEST_CODE = 4102;

  private static final String EXTRA_END_AT = "endsAtMs";
  private static final String EXTRA_SESSION_ID = "sessionId";
  private static final String EXTRA_API_URL = "apiUrl";
  private static final String EXTRA_TOKEN = "token";
  private static final String EXTRA_IDEMPOTENCY_KEY = "idempotencyKey";

  private static String currentSessionId;
  private static long currentEndsAtMs;

  private final Handler handler = new Handler(Looper.getMainLooper());
  private Ringtone ringtone;
  private Runnable tickRunnable;
  private boolean finishing;

  public static void start(Context context, String sessionId, long endsAtMs,
      String apiUrl, String token, String idempotencyKey) {
    currentSessionId = sessionId;
    currentEndsAtMs = endsAtMs;
    persist(context, sessionId, endsAtMs);
    Intent intent = new Intent(context, FocusTimerService.class);
    intent.setAction(ACTION_START);
    intent.putExtra(EXTRA_SESSION_ID, sessionId);
    intent.putExtra(EXTRA_END_AT, endsAtMs);
    intent.putExtra(EXTRA_API_URL, apiUrl);
    intent.putExtra(EXTRA_TOKEN, token);
    intent.putExtra(EXTRA_IDEMPOTENCY_KEY, idempotencyKey);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      context.startForegroundService(intent);
    } else {
      context.startService(intent);
    }
  }

  public static void stop(Context context) {
    currentSessionId = null;
    currentEndsAtMs = 0;
    persist(context, null, 0L);
    try {
      context.stopService(new Intent(context, FocusTimerService.class));
    } catch (Exception ignored) {
      // no-op
    }
  }

  private static void persist(Context context, String sessionId, long endsAtMs) {
    try {
      SharedPreferences.Editor editor = context
          .getSharedPreferences(FocusBlockAccessibilityService.PREFS_NAME, Context.MODE_PRIVATE)
          .edit();
      if (sessionId != null && endsAtMs > 0) {
        editor.putString(FocusBlockAccessibilityService.PREF_SESSION_ID, sessionId);
        editor.putLong(FocusBlockAccessibilityService.PREF_END_AT, endsAtMs);
      } else {
        editor.remove(FocusBlockAccessibilityService.PREF_SESSION_ID);
        editor.remove(FocusBlockAccessibilityService.PREF_END_AT);
      }
      editor.apply();
    } catch (Exception ignored) {
      // no-op
    }
  }

  public static String getCurrentSessionId() {
    return currentSessionId;
  }

  public static boolean isSessionScheduled(String sessionId) {
    return sessionId != null && sessionId.equals(currentSessionId) && currentEndsAtMs > 0;
  }

  public static long getCurrentEndsAtMs() {
    return currentEndsAtMs;
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    String action = intent == null ? null : intent.getAction();
    if (ACTION_STOP.equals(action)) {
      stopInternal();
      return START_NOT_STICKY;
    }

    if (ACTION_END.equals(action)) {
      ensureChannel();
      startForeground(NOTIFICATION_ID, buildNotification(0, true));
      finishNow(currentSessionId, currentEndsAtMs, null, null, null);
      return START_NOT_STICKY;
    }

    if (ACTION_START.equals(action) && intent != null) {
      String sessionId = intent.getStringExtra(EXTRA_SESSION_ID);
      long endsAtMs = intent.getLongExtra(EXTRA_END_AT, 0L);
      if (endsAtMs <= 0) {
        double endsAtDouble = intent.getDoubleExtra(EXTRA_END_AT, 0d);
        if (endsAtDouble > 0) endsAtMs = (long) endsAtDouble;
      }
      String apiUrl = intent.getStringExtra(EXTRA_API_URL);
      String token = intent.getStringExtra(EXTRA_TOKEN);
      String key = intent.getStringExtra(EXTRA_IDEMPOTENCY_KEY);
      startCountdown(sessionId, endsAtMs, apiUrl, token, key);
      return START_STICKY;
    }

    // The system restarted the service after the process was killed. Restore
    // the persisted session so the alarm still fires outside the app.
    if (intent == null) {
      SharedPreferences prefs = getSharedPreferences(
          FocusBlockAccessibilityService.PREFS_NAME, MODE_PRIVATE);
      String sessionId = prefs.getString(FocusBlockAccessibilityService.PREF_SESSION_ID, null);
      long endsAtMs = prefs.getLong(FocusBlockAccessibilityService.PREF_END_AT, 0L);
      if (sessionId != null && endsAtMs > 0) {
        startCountdown(sessionId, endsAtMs, null, null, null);
        return START_STICKY;
      }
    }

    stopInternal();
    return START_NOT_STICKY;
  }

  private void startCountdown(String sessionId, long endsAtMs, String apiUrl, String token, String key) {
    finishing = false;
    currentSessionId = sessionId;
    currentEndsAtMs = endsAtMs;
    persist(this, sessionId, endsAtMs);
    ensureChannel();
    startForeground(NOTIFICATION_ID, buildNotification(remainingMs(endsAtMs), false));
    scheduleEndAlarm(endsAtMs);

    if (tickRunnable != null) {
      handler.removeCallbacks(tickRunnable);
    }
    tickRunnable = new Runnable() {
      @Override
      public void run() {
        long remaining = remainingMs(endsAtMs);
        if (remaining <= 0) {
          finishNow(sessionId, endsAtMs, apiUrl, token, key);
          return;
        }
        updateNotification(remaining, false);
        long delay = remaining % 1000;
        if (delay <= 0) delay = 1000;
        handler.postDelayed(this, Math.min(1000, delay));
      }
    };
    handler.post(tickRunnable);
  }

  private void finishNow(String sessionId, long endsAtMs, String apiUrl, String token, String key) {
    if (finishing) {
      return;
    }
    finishing = true;
    cancelEndAlarm();
    updateNotification(0, true);
    playAlarm();

    FocusBlockAccessibilityService service = FocusBlockAccessibilityService.getInstance();
    if (service != null) {
      service.stopBlocking();
    }

    FocusBlockModule.notifySessionEnd(sessionId, endsAtMs);
    if (apiUrl != null && token != null && key != null && sessionId != null) {
      FocusBlockModule.completeSessionOnServer(apiUrl, sessionId, token, key);
    }
    final String endedSessionId = sessionId;
    handler.postDelayed(() -> {
      // A new session may have started during the alarm window.
      if (endedSessionId == null || endedSessionId.equals(currentSessionId)) {
        stopInternal();
      }
    }, 8000);
  }

  private void updateNotification(long remainingMs, boolean done) {
    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm != null) {
      nm.notify(NOTIFICATION_ID, buildNotification(remainingMs, done));
    }
  }

  private Notification buildNotification(long remainingMs, boolean done) {
    Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
    PendingIntent contentIntent = null;
    if (launch != null) {
      launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      contentIntent = PendingIntent.getActivity(this, 0, launch, flags);
    }

    String title = done ? "Sess\u00e3o conclu\u00edda" : "Sess\u00e3o de foco";
    String text = done ? "Tempo conclu\u00eddo. Bom trabalho." : "Tempo restante: " + format(remainingMs);

    NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle(title)
        .setContentText(text)
        .setOnlyAlertOnce(true)
        .setOngoing(!done)
        .setAutoCancel(done)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setPriority(NotificationCompat.PRIORITY_LOW)
        .setCategory(NotificationCompat.CATEGORY_PROGRESS);

    if (!done) {
      builder.setUsesChronometer(true);
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        builder.setChronometerCountDown(true);
      }
      builder.setWhen(System.currentTimeMillis() + remainingMs);
      builder.setShowWhen(true);
    } else {
      builder.setUsesChronometer(false);
      builder.setShowWhen(false);
    }

    if (contentIntent != null) {
      builder.setContentIntent(contentIntent);
    }
    return builder.build();
  }

  private void ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
    NotificationChannel channel = new NotificationChannel(
        CHANNEL_ID,
        "Timer de foco",
        NotificationManager.IMPORTANCE_LOW);
    channel.setDescription("Mostra a contagem da sess\u00e3o de foco.");
    channel.setShowBadge(false);
    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm != null) {
      nm.createNotificationChannel(channel);
    }
  }

  private void playAlarm() {
    try {
      Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
      if (sound == null) {
        sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
      }
      ringtone = RingtoneManager.getRingtone(getApplicationContext(), sound);
      if (ringtone != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
          ringtone.setAudioAttributes(new AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_ALARM)
              .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
              .build());
        }
        ringtone.play();
      }
    } catch (Exception ignored) {
      // no-op
    }

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
        if (vm != null) {
          vm.getDefaultVibrator().vibrate(VibrationEffect.createOneShot(1200, VibrationEffect.DEFAULT_AMPLITUDE));
        }
      } else {
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (v != null) {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            v.vibrate(VibrationEffect.createOneShot(1200, VibrationEffect.DEFAULT_AMPLITUDE));
          } else {
            v.vibrate(1200);
          }
        }
      }
    } catch (Exception ignored) {
      // no-op
    }

    handler.postDelayed(this::stopAlarmSound, 8000);
  }

  private void stopAlarmSound() {
    try {
      if (ringtone != null && ringtone.isPlaying()) {
        ringtone.stop();
      }
    } catch (Exception ignored) {
      // no-op
    }
    ringtone = null;
  }

  private void scheduleEndAlarm(long endsAtMs) {
    if (endsAtMs <= 0) return;
    try {
      AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
      if (am == null) return;
      Intent intent = new Intent(this, FocusTimerService.class);
      intent.setAction(ACTION_END);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent pending = PendingIntent.getService(this, ALARM_REQUEST_CODE, intent, flags);
      if (pending == null) return;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAtMs, pending);
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAtMs, pending);
      } else {
        am.setExact(AlarmManager.RTC_WAKEUP, endsAtMs, pending);
      }
    } catch (Exception ignored) {
      // The foreground handler still fires while the process is alive.
    }
  }

  private void cancelEndAlarm() {
    try {
      AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
      if (am == null) return;
      Intent intent = new Intent(this, FocusTimerService.class);
      intent.setAction(ACTION_END);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent pending = PendingIntent.getService(this, ALARM_REQUEST_CODE, intent, flags);
      if (pending != null) {
        am.cancel(pending);
      }
    } catch (Exception ignored) {
      // no-op
    }
  }

  private void stopInternal() {
    finishing = false;
    if (tickRunnable != null) {
      handler.removeCallbacks(tickRunnable);
      tickRunnable = null;
    }
    cancelEndAlarm();
    stopAlarmSound();
    currentSessionId = null;
    currentEndsAtMs = 0;
    persist(this, null, 0L);
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(STOP_FOREGROUND_REMOVE);
      } else {
        stopForeground(true);
      }
    } catch (Exception ignored) {
      // no-op
    }
    stopSelf();
  }

  private static long remainingMs(long endsAtMs) {
    return Math.max(0L, endsAtMs - System.currentTimeMillis());
  }

  private static String format(long ms) {
    long totalSeconds = (long) Math.ceil(ms / 1000.0);
    long minutes = totalSeconds / 60;
    long seconds = totalSeconds % 60;
    return String.format("%02d:%02d", minutes, seconds);
  }

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  @Override
  public void onDestroy() {
    if (tickRunnable != null) {
      handler.removeCallbacks(tickRunnable);
      tickRunnable = null;
    }
    stopAlarmSound();
    super.onDestroy();
  }
}
