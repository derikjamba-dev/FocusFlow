const { withAndroidManifest } = require('@expo/config-plugins');

const ANDROID_PACKAGE = 'com.focusflow.app';

module.exports = function withFocusBlock(config) {
  config = ensureAndroidPackage(config);

  config = withAndroidManifest(config, (manifestConfig) => {
    const manifest = manifestConfig.modResults.manifest;

    manifest['uses-permission'] = (manifest['uses-permission'] || []).filter(
      (permission) =>
        permission.$ &&
        permission.$['android:name'] !== 'android.permission.SYSTEM_ALERT_WINDOW'
    );
    const hasPermission = (name) =>
      manifest['uses-permission'].some((p) => p.$ && p.$['android:name'] === name);
    if (!hasPermission('android.permission.VIBRATE')) {
      manifest['uses-permission'].push({
        $: { 'android:name': 'android.permission.VIBRATE' },
      });
    }
    for (const permission of [
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.SCHEDULE_EXACT_ALARM',
    ]) {
      if (!hasPermission(permission)) {
        manifest['uses-permission'].push({ $: { 'android:name': permission } });
      }
    }

    manifestConfig.modResults = { manifest };
    return manifestConfig;
  });

  return config;
};

function ensureAndroidPackage(config) {
  if (!config.android) {
    config.android = {};
  }
  if (!config.android.package) {
    config.android.package = ANDROID_PACKAGE;
  }
  return config;
}