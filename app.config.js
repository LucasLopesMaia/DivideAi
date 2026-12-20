// Lets CI stamp the version and build number into each APK, so new APKs install as updates.
module.exports = ({ config }) => ({
  ...config,
  version: process.env.APP_VERSION || config.version,
  android: {
    ...config.android,
    versionCode: Number(process.env.BUILD_NUMBER || config.android.versionCode),
  },
});
