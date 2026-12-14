package com.focusflow.focusblock;

import android.accessibilityservice.AccessibilityService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;

import java.util.HashSet;
import java.util.Set;

public class FocusBlockAccessibilityService extends AccessibilityService {

  private static final String TAG = "FocusFlowBlock";
  public static final String PREFS_NAME = "focusflow-focus-state";
  public static final String PREF_SESSION_ID = "sessionId";
  public static final String PREF_END_AT = "endsAtMs";

  private static FocusBlockAccessibilityService instance;

  private final Set<String> blockedPackages = new HashSet<>();
  private final Handler handler = new Handler(Looper.getMainLooper());

  private volatile boolean focusActive = false;
  private long graceUntilMs = 0;
  private int unlockUses = 0;
  private int unlockLimit = 2;
  private long graceDurationMs = 30_000L;

  private String lastForegroundPackage = null;
  private BlockOverlayView overlayView;
  private Runnable graceExpiryRunnable;
  private Runnable sessionEndRunnable;

  // Only kept in memory. Persisting the token would be a security regression.
  private String sessionId;
  private long sessionEndsAtMs;
  private String sessionApiUrl;
  private String sessionToken;
  private String sessionIdempotencyKey;

  public static FocusBlockAccessibilityService getInstance() {
    return instance;
  }

  public static boolean isServiceEnabled(Context context) {
    String enabled = Settings.Secure.getString(
        context.getContentResolver(),
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
    if (enabled == null) {
      return false;
    }
    ComponentName component = new ComponentName(context, FocusBlockAccessibilityService.class);
    String flatten = component.flattenToString();
    for (String name : enabled.split(":")) {
      if (name.equalsIgnoreCase(flatten)) {
        return true;
      }
    }
    return false;
  }

  @Override
  protected void onServiceConnected() {
    super.onServiceConnected();
    instance = this;
    restoreScheduledEnd();
  }

  @Override
  public boolean onUnbind(Intent intent) {
    hideOverlay();
    if (instance == this) {
      instance = null;
    }
    return super.onUnbind(intent);
  }

  @Override
  public void onDestroy() {
    cancelGraceExpiry();
    // Keep the persisted end time: if Android restarts the accessibility
    // service, it can still stop blocking without the JS thread.
    cancelSessionEndRunnable();
    hideOverlay();
    if (instance == this) {
      instance = null;
    }
    super.onDestroy();
  }

  public void startBlocking(Set<String> packages, long graceDurationMs, int unlockLimit) {
    cancelGraceExpiry();
    this.blockedPackages.clear();
    this.blockedPackages.addAll(packages);
    this.graceDurationMs = graceDurationMs;
    this.unlockLimit = unlockLimit;
    this.unlockUses = 0;
    this.graceUntilMs = 0;
    this.focusActive = true;
    hideOverlay();
  }

  public void stopBlocking() {
    cancelGraceExpiry();
    this.focusActive = false;
    this.blockedPackages.clear();
    this.unlockUses = 0;
    this.graceUntilMs = 0;
    hideOverlay();
  }

  public void grantGrace() {
    if (!focusActive) {
      return;
    }
    if (unlockUses >= unlockLimit) {
      return;
    }
    unlockUses++;
    graceUntilMs = System.currentTimeMillis() + graceDurationMs;
    hideOverlay();
    scheduleGraceExpiry();
  }

  public boolean isFocusActive() {
    return focusActive;
  }

  public int getUnlockUses() {
    return unlockUses;
  }

  public int getUnlockLimit() {
    return unlockLimit;
  }

  public long graceRemainingMillis() {
    if (!focusActive) {
      return 0;
    }
    long diff = graceUntilMs - System.currentTimeMillis();
    return diff > 0 ? diff : 0;
  }

  /** Called from JS when a session starts or resumes. */
  public void scheduleSessionEnd(
      String sessionId,
      long endsAtMs,
      String apiUrl,
      String token,
      String idempotencyKey) {
    cancelSessionEnd();
    this.sessionId = sessionId;
    this.sessionEndsAtMs = endsAtMs;
    this.sessionApiUrl = apiUrl;
    this.sessionToken = token;
    this.sessionIdempotencyKey = idempotencyKey;
    persistSessionEnd(sessionId, endsAtMs);
    postSessionEndRunnable();
  }

  /** Called from JS on pause, discard, or manual completion. */
  public void cancelSessionEnd() {
    cancelSessionEndRunnable();
    sessionId = null;
    sessionEndsAtMs = 0;
    sessionApiUrl = null;
    sessionToken = null;
    sessionIdempotencyKey = null;
    clearPersistedSessionEnd();
  }

  private void cancelSessionEndRunnable() {
    if (sessionEndRunnable != null) {
      handler.removeCallbacks(sessionEndRunnable);
      sessionEndRunnable = null;
    }
  }

  private void postSessionEndRunnable() {
    if (sessionId == null || sessionEndsAtMs <= 0) {
      return;
    }
    if (sessionEndRunnable != null) {
      handler.removeCallbacks(sessionEndRunnable);
    }
    sessionEndRunnable = new Runnable() {
      @Override
      public void run() {
        handleSessionEnd();
      }
    };
    long delay = Math.max(0L, sessionEndsAtMs - System.currentTimeMillis());
    handler.postDelayed(sessionEndRunnable, delay);
  }

  /** A service restart loses the in-memory token; we can still stop blocking. */
  private void restoreScheduledEnd() {
    cancelSessionEndRunnable();
    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
    String storedId = prefs.getString(PREF_SESSION_ID, null);
    long storedEnd = prefs.getLong(PREF_END_AT, 0L);
    if (storedId == null || storedEnd <= 0) {
      return;
    }

    if (sessionId == null || !sessionId.equals(storedId)) {
      // New process (or a different session): in-memory credentials are gone.
      sessionId = storedId;
      sessionEndsAtMs = storedEnd;
      sessionApiUrl = null;
      sessionToken = null;
      sessionIdempotencyKey = null;
    } else {
      sessionEndsAtMs = storedEnd;
    }

    if (storedEnd <= System.currentTimeMillis()) {
      handleSessionEnd();
      return;
    }

    if (sessionApiUrl != null && sessionToken != null && sessionIdempotencyKey != null) {
      postSessionEndRunnable();
      return;
    }

    sessionEndRunnable = new Runnable() {
      @Override
      public void run() {
        handleSessionEnd();
      }
    };
    handler.postDelayed(sessionEndRunnable, storedEnd - System.currentTimeMillis());
  }

  private void persistSessionEnd(String id, long endsAtMs) {
    getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        .edit()
        .putString(PREF_SESSION_ID, id)
        .putLong(PREF_END_AT, endsAtMs)
        .apply();
  }

  private void clearPersistedSessionEnd() {
    getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        .edit()
        .remove(PREF_SESSION_ID)
        .remove(PREF_END_AT)
        .apply();
  }

  private void handleSessionEnd() {
    final String endedSessionId = sessionId;
    final String apiUrl = sessionApiUrl;
    final String token = sessionToken;
    final String key = sessionIdempotencyKey;

    cancelSessionEnd();

    // Blocking ends even if the React Native JS thread is paused/killed.
    stopBlocking();

    // The foreground timer service also ends the session (alarm + completion).
    // Only complete here when that service is not tracking this session.
    if (endedSessionId != null && FocusTimerService.isSessionScheduled(endedSessionId)) {
      return;
    }

    FocusBlockModule.notifySessionEnd(endedSessionId, System.currentTimeMillis());

    if (endedSessionId != null && apiUrl != null && token != null && key != null) {
      FocusBlockModule.completeSessionOnServer(apiUrl, endedSessionId, token, key);
    }
  }

  private void cancelGraceExpiry() {
    if (graceExpiryRunnable != null) {
      handler.removeCallbacks(graceExpiryRunnable);
      graceExpiryRunnable = null;
    }
  }

  /**
   * Re-show the overlay when the temporary unlock expires. Without this, a
   * user who stays inside the blocked app is never blocked again for that
   * session because no window-state event arrives.
   */
  private void scheduleGraceExpiry() {
    cancelGraceExpiry();
    final long dueAt = graceUntilMs;
    graceExpiryRunnable = new Runnable() {
      @Override
      public void run() {
        graceExpiryRunnable = null;
        if (!focusActive || blockedPackages.isEmpty()) {
          return;
        }
        if (dueAt > System.currentTimeMillis()) {
          handler.postDelayed(this, dueAt - System.currentTimeMillis());
          return;
        }
        if (lastForegroundPackage != null && blockedPackages.contains(lastForegroundPackage)) {
          showOverlay();
        }
      }
    };
    long delay = Math.max(0L, dueAt - System.currentTimeMillis());
    handler.postDelayed(graceExpiryRunnable, delay);
  }

  @Override
  public void onAccessibilityEvent(AccessibilityEvent event) {
    if (event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      return;
    }

    CharSequence pkg = event.getPackageName();
    if (pkg == null) {
      return;
    }
    String packageName = pkg.toString();
    if (packageName.equals(getPackageName())) {
      // Ignore events caused by our own overlay/activity.
      return;
    }
    lastForegroundPackage = packageName;

    if (!focusActive || blockedPackages.isEmpty()) {
      hideOverlay();
      return;
    }
    if (!blockedPackages.contains(packageName)) {
      hideOverlay();
      return;
    }
    if (System.currentTimeMillis() < graceUntilMs) {
      hideOverlay();
      return;
    }

    showOverlay();
  }

  @Override
  public void onInterrupt() {
    // no-op
  }

  private void showOverlay() {
    if (overlayView != null) {
      return;
    }
    try {
      WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
      BlockOverlayView.OverlayListener listener = new BlockOverlayView.OverlayListener() {
        @Override
        public boolean canUnlock() {
          return unlockUses < unlockLimit;
        }

        @Override
        public int unlocksRemaining() {
          return unlockLimit - unlockUses;
        }

        @Override
        public int unlocksLimit() {
          return unlockLimit;
        }

        @Override
        public long graceSeconds() {
          return graceDurationMs / 1000L;
        }

        @Override
        public void onUnlock() {
          grantGrace();
        }
      };
      overlayView = new BlockOverlayView(this, listener);
      overlayView.bind();
      wm.addView(overlayView, overlayView.getOverlayParams());
    } catch (Exception e) {
      Log.e(TAG, "showOverlay failed", e);
      overlayView = null;
    }
  }

  private void hideOverlay() {
    if (overlayView == null) {
      return;
    }
    try {
      WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
      wm.removeView(overlayView);
    } catch (Exception ignored) {
      // no-op
    }
    overlayView = null;
  }
}
