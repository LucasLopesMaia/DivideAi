// Signs release APKs with a fixed keystore (provided by CI through env vars),
// so every new APK installs as an update over the previous one.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (System.getenv("DIVIDEAI_STORE_FILE")) {
                storeFile file(System.getenv("DIVIDEAI_STORE_FILE"))
                storePassword System.getenv("DIVIDEAI_STORE_PASSWORD")
                keyAlias System.getenv("DIVIDEAI_KEY_ALIAS")
                keyPassword System.getenv("DIVIDEAI_KEY_PASSWORD")
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: expected a Groovy build.gradle');
    }
    if (!src.includes('DIVIDEAI_STORE_FILE')) {
      src = src.replace(/signingConfigs\s*\{/, (m) => `${m}${RELEASE_CONFIG}`);
      // in the release build type, use our key when available
      const idx = src.indexOf('buildTypes {');
      if (idx < 0) throw new Error('withReleaseSigning: buildTypes not found');
      const head = src.slice(0, idx);
      const tail = src
        .slice(idx)
        .replace(
          /(release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
          `$1signingConfig System.getenv("DIVIDEAI_STORE_FILE") ? signingConfigs.release : signingConfigs.debug`,
        );
      src = head + tail;
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
