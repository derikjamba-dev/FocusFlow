package com.focusflow.focusblock;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URLEncoder;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.annotation.Nonnull;

public class FocusBlockModule extends ReactContextBaseJavaModule {

  public static final String NAME = "FocusBlock";
  public static final String SESSION_END_EVENT = "FocusFlowSessionEnd";

  private static final String TAG = "FocusFlowBlock";
  private static final ExecutorService HTTP_EXECUTOR = Executors.newSingleThreadExecutor();

  private static FocusBlockModule instance;

  private final ReactApplicationContext reactContext;
  private final Set<String> activeBlockedPackages = new HashSet<>();

  public FocusBlockModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    instance = this;
  }

  @Override
  @Nonnull
  public String getName() {
    return NAME;
  }

  public void emitEvent(String name, WritableMap data) {
    reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
        .emit(name, data);
  }

  public static void notifySessionEnd(String sessionId, long endedAtMs) {
    FocusBlockModule current = instance;
    if (current == null || sessionId == null) {
      return;
    }
    WritableMap map = Arguments.createMap();
    map.putString("sessionId", sessionId);
    map.putDouble("endedAtMs", (double) endedAtMs);
    current.emitEvent(SESSION_END_EVENT, map);
  }

  /**
   * Completes the server session from the native side when the JS thread is
   * paused in the background. Uses a one-shot executor and never touches the UI.
   */
  public static void completeSessionOnServer(
      String apiUrl, String sessionId, String token, String idempotencyKey) {
    HTTP_EXECUTOR.execute(() -> {
      HttpURLConnection connection = null;
      try {
        String base = apiUrl.endsWith("/") ? apiUrl.substring(0, apiUrl.length() - 1) : apiUrl;
        String encodedId = URLEncoder.encode(sessionId, StandardCharsets.UTF_8.name());
        URL url = new URL(base + "/sessions/" + encodedId + "/complete");
        byte[] payload = "{\"completed\":true}".getBytes(StandardCharsets.UTF_8);

        connection = (HttpURLConnection) url.openConnection();
        connection.setRequestMethod("POST");
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(15_000);
        connection.setRequestProperty("Authorization", "Bearer " + token);
        connection.setRequestProperty("Content-Type", "application/json");
        connection.setRequestProperty("Idempotency-Key", idempotencyKey);
        connection.setDoOutput(true);
        connection.setFixedLengthStreamingMode(payload.length);

        try (OutputStream out = connection.getOutputStream()) {
          out.write(payload);
        }

        int status = connection.getResponseCode();
        if (status < 200 || status >= 300) {
          Log.w(TAG, "Native session completion returned HTTP " + status);
        } else {
          Log.d(TAG, "Native session completion succeeded");
        }
      } catch (Exception e) {
        Log.e(TAG, "Native session completion failed", e);
      } finally {
        if (connection != null) {
          connection.disconnect();
        }
      }
    });
  }

  private FocusBlockAccessibilityService getService() {
    return FocusBlockAccessibilityService.getInstance();
  }

  @ReactMethod
  public void startBlocking(ReadableArray packages, ReadableMap options) {
    activeBlockedPackages.clear();
    if (packages != null) {
      for (int i = 0; i < packages.size(); i++) {
        activeBlockedPackages.add(packages.getString(i));
      }
    }

    int graceSeconds = 30;
    int unlockLimit = 2;
    if (options != null) {
      if (options.hasKey("graceSeconds")) {
        graceSeconds = options.getInt("graceSeconds");
      }
      if (options.hasKey("unlockLimit")) {
        unlockLimit = options.getInt("unlockLimit");
      }
    }

    FocusBlockAccessibilityService service = getService();
    if (service != null) {
      service.startBlocking(new HashSet<>(activeBlockedPackages), graceSeconds * 1000L, unlockLimit);
    }
  }

  @ReactMethod
  public void stopBlocking() {
    activeBlockedPackages.clear();
    FocusBlockAccessibilityService service = getService();
    if (service != null) {
      service.stopBlocking();
    }
  }

  @ReactMethod
  public void scheduleSessionEnd(ReadableMap options) {
    scheduleLocalTimer(options);

    FocusBlockAccessibilityService service = getService();
    if (service == null || options == null) {
      return;
    }
    String sessionId = options.hasKey("sessionId") ? options.getString("sessionId") : null;
    String apiUrl = options.hasKey("apiUrl") ? options.getString("apiUrl") : null;
    String token = options.hasKey("token") ? options.getString("token") : null;
    String key = options.hasKey("idempotencyKey") ? options.getString("idempotencyKey") : null;
    double endsAt = options.hasKey("endsAtMs") ? options.getDouble("endsAtMs") : 0;
    if (sessionId == null || apiUrl == null || token == null || key == null || endsAt <= 0) {
      return;
    }
    service.scheduleSessionEnd(sessionId, (long) endsAt, apiUrl, token, key);
  }

  @ReactMethod
  public void cancelSessionEnd() {
    cancelLocalTimer();
    FocusBlockAccessibilityService service = getService();
    if (service != null) {
      service.cancelSessionEnd();
    }
  }

  private void scheduleLocalTimer(ReadableMap options) {
    if (options == null) return;
    String sessionId = options.hasKey("sessionId") ? options.getString("sessionId") : null;
    String apiUrl = options.hasKey("apiUrl") ? options.getString("apiUrl") : null;
    String token = options.hasKey("token") ? options.getString("token") : null;
    String key = options.hasKey("idempotencyKey") ? options.getString("idempotencyKey") : null;
    double endsAt = options.hasKey("endsAtMs") ? options.getDouble("endsAtMs") : 0;
    if (sessionId == null || apiUrl == null || token == null || key == null || endsAt <= 0) {
      return;
    }
    try {
      FocusTimerService.start(reactContext, sessionId, (long) endsAt, apiUrl, token, key);
    } catch (Exception e) {
      Log.w(TAG, "Unable to start focus timer service", e);
    }
  }

  private void cancelLocalTimer() {
    try {
      FocusTimerService.stop(reactContext);
    } catch (Exception e) {
      Log.w(TAG, "Unable to stop focus timer service", e);
    }
  }

  @ReactMethod
  public void getScheduledSessionEnd(Promise promise) {
    String scheduledSessionId = FocusTimerService.getCurrentSessionId();
    long scheduledEndsAt = FocusTimerService.getCurrentEndsAtMs();

    if (scheduledSessionId == null) {
      // The service may have been killed with the process; the accessibility
      // service persists the end time so the countdown can be restored.
      SharedPreferences prefs = reactContext.getSharedPreferences(
          FocusBlockAccessibilityService.PREFS_NAME, Context.MODE_PRIVATE);
      scheduledSessionId = prefs.getString(FocusBlockAccessibilityService.PREF_SESSION_ID, null);
      scheduledEndsAt = prefs.getLong(FocusBlockAccessibilityService.PREF_END_AT, 0L);
    }

    WritableMap map = Arguments.createMap();
    map.putString("sessionId", scheduledSessionId);
    map.putDouble("endsAtMs", (double) scheduledEndsAt);
    promise.resolve(map);
  }

  @ReactMethod
  public void hasBlockedPackages(Promise promise) {
    promise.resolve(activeBlockedPackages.size() > 0);
  }

  @ReactMethod
  public void isAccessibilityServiceEnabled(Promise promise) {
    promise.resolve(FocusBlockAccessibilityService.isServiceEnabled(reactContext));
  }

  @ReactMethod
  public void getBlockState(Promise promise) {
    WritableMap map = Arguments.createMap();
    FocusBlockAccessibilityService service = getService();
    if (service != null) {
      map.putBoolean("active", service.isFocusActive());
      map.putInt("unlocksUsed", service.getUnlockUses());
      map.putInt("unlockLimit", service.getUnlockLimit());
      map.putDouble("graceRemainingMs", (double) service.graceRemainingMillis());
    } else {
      map.putBoolean("active", false);
      map.putInt("unlocksUsed", 0);
      map.putInt("unlockLimit", 2);
      map.putDouble("graceRemainingMs", 0);
    }
    promise.resolve(map);
  }

  @ReactMethod
  public void openAccessibilitySettings() {
    Activity activity = getCurrentActivity();
    Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    if (activity != null) {
      activity.startActivity(intent);
    } else {
      reactContext.startActivity(intent);
    }
  }

  @ReactMethod
  public void getInstalledApps(Promise promise) {
    try {
      PackageManager pm = reactContext.getPackageManager();
      Intent launcherIntent = new Intent(Intent.ACTION_MAIN);
      launcherIntent.addCategory(Intent.CATEGORY_LAUNCHER);
      List<ResolveInfo> apps = pm.queryIntentActivities(launcherIntent, 0);

      WritableArray result = Arguments.createArray();
      String selfPackage = reactContext.getPackageName();
      for (ResolveInfo info : apps) {
        String packageName = info.activityInfo.packageName;
        if (packageName.equals(selfPackage)) {
          continue;
        }
        String label = String.valueOf(info.loadLabel(pm));
        WritableMap map = Arguments.createMap();
        map.putString("packageName", packageName);
        map.putString("label", label);
        String icon = iconToBase64(info.loadIcon(pm));
        if (icon != null) {
          map.putString("icon", icon);
        }
        result.pushMap(map);
      }
      promise.resolve(result);
    } catch (Exception e) {
      promise.reject("GET_APPS_ERROR", "Falha ao listar aplicações", e);
    }
  }

  /** Loads an app icon as a small PNG data-URL, or null when unavailable. */
  private String iconToBase64(Drawable drawable) {
    try {
      int size = 96;
      Bitmap bitmap;
      if (drawable instanceof BitmapDrawable) {
        bitmap = Bitmap.createScaledBitmap(((BitmapDrawable) drawable).getBitmap(), size, size, true);
      } else {
        bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        drawable.setBounds(0, 0, size, size);
        drawable.draw(canvas);
      }
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      bitmap.compress(Bitmap.CompressFormat.PNG, 80, out);
      return "data:image/png;base64,"
          + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    } catch (Exception e) {
      return null;
    }
  }
}
