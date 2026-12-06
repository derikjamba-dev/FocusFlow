const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');

const NETWORK_SECURITY_CONFIG_RESOURCE = '@xml/network_security_config';

/**
 * Allow plain HTTP only to the hosts FocusFlow actually talks to.
 *
 * Debug builds already get `android:usesCleartextTraffic="true"` from the Expo
 * template, but that override lives in `src/debug` and is absent from release
 * variants. Without this plugin any release APK silently blocks every `http://`
 * request, so the API has to be served over HTTPS or opted in here explicitly.
 */
module.exports = function withCleartextTraffic(config, props = {}) {
  const hosts = resolveHosts(props.hosts);

  if (hosts.length === 0) {
    return config;
  }

  config = withDangerousMod(config, [
    'android',
    async (dangerousConfig) => {
      const resDir = path.join(
        dangerousConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml'
      );
      fs.mkdirSync(resDir, { recursive: true });
      fs.writeFileSync(
        path.join(resDir, 'network_security_config.xml'),
        buildNetworkSecurityConfig(hosts),
        'utf8'
      );
      return dangerousConfig;
    },
  ]);

  config = withAndroidManifest(config, (manifestConfig) => {
    const application = manifestConfig.modResults.manifest.application;
    if (Array.isArray(application)) {
      application[0].$['android:networkSecurityConfig'] = NETWORK_SECURITY_CONFIG_RESOURCE;
    } else {
      application.$['android:networkSecurityConfig'] = NETWORK_SECURITY_CONFIG_RESOURCE;
    }
    return manifestConfig;
  });

  return config;
};

function resolveHosts(configuredHosts) {
  if (Array.isArray(configuredHosts) && configuredHosts.length > 0) {
    return configuredHosts.filter(Boolean);
  }

  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) {
    return [];
  }

  try {
    return [new URL(apiUrl).hostname];
  } catch {
    return [];
  }
}

function buildNetworkSecurityConfig(hosts) {
  const domains = hosts
    .map((host) => `    <domain includeSubdomains="false">${host}</domain>`)
    .join('\n');

  return `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
${domains}
  </domain-config>
</network-security-config>
`;
}