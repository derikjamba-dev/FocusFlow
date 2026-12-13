# Mobile platform notes

## Android-only (for now)

FocusFlow's focus mode relies on an **Android accessibility service** to detect
when a blocked app comes to the foreground and to draw the full-screen block
overlay. iOS does not expose an equivalent API to third-party apps, so the
blocker cannot be ported one-to-one.

Decision:

- Ship the blocker as an Android-only feature.
- Keep the timer, tasks, sessions and analytics fully cross-platform.
- Revisit iOS with **Screen Time API / Device Activity** (requires an Apple
  entitlement and a different UX) or with Shortcuts-based reminders.

## Accessibility consent (Play Store policy)

Before opening the system accessibility settings, the app now shows an explicit
consent dialog explaining:

- the service only detects the foreground app during a focus session;
- screen content, text and keystrokes are never read;
- nothing is uploaded to a server;
- the user can disable the service at any time.

The consent is stored locally (`focusflow:accessibility-consent`) and the dialog
is only shown again after a reinstall/clear data.

The release manifest does not request `SYSTEM_ALERT_WINDOW`: the overlay uses
`TYPE_ACCESSIBILITY_OVERLAY`, so no draw-over-other-apps permission is needed.

## Icons

`getInstalledApps()` now returns a small PNG data-URL for each installed app, so
the blocklist shows the real launcher icon instead of a letter avatar (the avatar
remains as a fallback when an icon cannot be decoded).

## Scheduling and background completion

Scheduled focus sessions are not implemented yet. They need local notifications
(`expo-notifications`) plus background scheduling.

The current timer now hands the session end time to the Android accessibility
service. When the app is in the background:

- the service stops blocking at `endsAt` without waiting for the JS timer;
- when it still has the session token in memory, it also completes the session
  directly against the API, with an idempotency key;
- if Android restarts the service after the process was killed, the persisted
  end time still stops blocking, but server completion waits for the next app
  open because the token is intentionally never persisted.

Temporary unlocks are re-armed after the grace period, so staying inside a
blocked app cannot silently disable blocking for the rest of the session.

## Release signing

Release builds use the debug keystore unless a production keystore is
configured. Set these variables in CI or in `~/.gradle/gradle.properties`:

```properties
FOCUSFLOW_RELEASE_STORE_FILE=C:/secure/focusflow-release.keystore
FOCUSFLOW_RELEASE_STORE_PASSWORD=...
FOCUSFLOW_RELEASE_KEY_ALIAS=focusflow
FOCUSFLOW_RELEASE_KEY_PASSWORD=...
```

The keystore and its passwords must never be committed. Switching from the
debug key to a production key changes the APK signature, so existing sideload
users must uninstall the debug-signed app before installing the production one.
