const { withAndroidManifest, withAppBuildGradle, withInfoPlist } = require("expo/config-plugins");
const storeReleaseSigning = require("./store-release-signing.cjs");
const fi = require("../locales/fi.json");
const en = require("../locales/en.json");

const localNetworkPurpose = "NSLocalNetworkUsageDescription";
const developmentPurpose = {
  fi: {
    locale: fi,
    purpose:
      "Kehitysversio käyttää lähiverkkoa yhteyden muodostamiseen tietokoneen kehityspalvelimiin.",
  },
  en: {
    locale: en,
    purpose:
      "This development build uses the local network to connect to development servers on your computer.",
  },
};

// A release never silently inherits Expo's arbitrary-load template exception.
// Explicit lab builds may use private HTTP; JS endpoint guards still reject public HTTP.
module.exports = function withSecurityBoundaries(config) {
  const development = process.env.EXPO_PUBLIC_APP_ENV === "development";
  if (process.env.EXPO_PUBLIC_APP_ENV === "production") {
    config = withAppBuildGradle(config, (next) => {
      if (next.modResults.language !== "groovy")
        throw Error("Review Android store signing for this Gradle language");
      next.modResults.contents = storeReleaseSigning(next.modResults.contents);
      return next;
    });
  }
  if (development) {
    // Expo accepts inline localization alongside its file-based locales.
    config.locales = { ...config.locales };
    for (const [language, { locale, purpose }] of Object.entries(developmentPurpose)) {
      config.locales[language] = {
        ...locale,
        ios: { ...locale.ios, [localNetworkPurpose]: purpose },
      };
    }
  }
  config = withInfoPlist(config, (next) => {
    if (development) next.modResults[localNetworkPurpose] = developmentPurpose.fi.purpose;
    else {
      delete next.modResults[localNetworkPurpose];
      // The Expo template advertises Metro discovery even in release profiles.
      delete next.modResults.NSBonjourServices;
    }
    next.modResults.NSAppTransportSecurity = {
      NSAllowsArbitraryLoads: development,
      NSAllowsLocalNetworking: development,
      NSAllowsArbitraryLoadsInWebContent: false,
      NSAllowsArbitraryLoadsForMedia: false,
      NSExceptionDomains: {},
    };
    return next;
  });
  return withAndroidManifest(config, (next) => {
    const apps = next.modResults.manifest.application;
    if (!Array.isArray(apps) || apps.length !== 1) throw Error("invalid_android_application");
    apps[0].$["android:allowBackup"] = "false";
    apps[0].$["android:usesCleartextTraffic"] = development ? "true" : "false";
    return next;
  });
};
