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

## Icons

`getInstalledApps()` now returns a small PNG data-URL for each installed app, so
the blocklist shows the real launcher icon instead of a letter avatar (the avatar
remains as a fallback when an icon cannot be decoded).

## Scheduling

Scheduled focus sessions are not implemented yet. They need local notifications
(`expo-notifications`) plus background scheduling; the current timer is designed
to keep running while the app is open and restore the remaining time from
`endsAt` after a reload.
