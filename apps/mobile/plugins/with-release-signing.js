const { withAppBuildGradle } = require('@expo/config-plugins');

/**
 * Makes the generated Android project support a production keystore without
 * committing any secret. Set FOCUSFLOW_RELEASE_STORE_FILE,
 * FOCUSFLOW_RELEASE_STORE_PASSWORD, FOCUSFLOW_RELEASE_KEY_ALIAS and
 * FOCUSFLOW_RELEASE_KEY_PASSWORD in the environment (or in Gradle properties)
 * before running assembleRelease.
 *
 * Without those variables the release signing config falls back to the debug
 * keystore so local verification still works.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (gradleConfig) => {
    let contents = gradleConfig.modResults.contents;

    // Do not patch twice if prebuild runs over an already-generated project.
    if (contents.includes('FOCUSFLOW_RELEASE_STORE_FILE')) {
      return gradleConfig;
    }

    contents = addSigningVariables(contents);
    contents = addReleaseSigningConfig(contents);
    contents = useReleaseSigningInReleaseBuildType(contents);

    gradleConfig.modResults.contents = contents;
    return gradleConfig;
  });
};

function addSigningVariables(contents) {
  const variables = `
// focusflow-release-signing
// Set these in the environment or in Gradle properties. Never commit secrets.
// When absent, the values below keep local release builds on the debug key.
def releaseStoreFile = System.getenv('FOCUSFLOW_RELEASE_STORE_FILE') ?: findProperty('FOCUSFLOW_RELEASE_STORE_FILE') ?: 'debug.keystore'
def releaseStorePassword = System.getenv('FOCUSFLOW_RELEASE_STORE_PASSWORD') ?: findProperty('FOCUSFLOW_RELEASE_STORE_PASSWORD') ?: 'android'
def releaseKeyAlias = System.getenv('FOCUSFLOW_RELEASE_KEY_ALIAS') ?: findProperty('FOCUSFLOW_RELEASE_KEY_ALIAS') ?: 'androiddebugkey'
def releaseKeyPassword = System.getenv('FOCUSFLOW_RELEASE_KEY_PASSWORD') ?: findProperty('FOCUSFLOW_RELEASE_KEY_PASSWORD') ?: 'android'
`;

  const jscLine = /(^def jscFlavor = [^\n]*\n)/m;
  if (jscLine.test(contents)) {
    return contents.replace(jscLine, (match) => `${match}${variables}`);
  }

  return contents.replace(/\nandroid\s*\{/, `${variables}\nandroid {`);
}

function addReleaseSigningConfig(contents) {
  const releaseBlock = `        release {
            storeFile file(releaseStoreFile)
            storePassword releaseStorePassword
            keyAlias releaseKeyAlias
            keyPassword releaseKeyPassword
        }`;

  const debugBlock = /signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\n\s*\}/;
  if (debugBlock.test(contents)) {
    return contents.replace(debugBlock, (match) => `${match}\n${releaseBlock}`);
  }

  return contents;
}

function useReleaseSigningInReleaseBuildType(contents) {
  return contents.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release'
  );
}
