import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { requiredAndroidPermissions } from "./android-release-manifest-policy.mjs";
import { releasePurposeText } from "./ios-release-purpose-policy.mjs";

const cwd = fileURLToPath(new URL("../../mobile/app/", import.meta.url));
function introspect(profile) {
  const run = spawnSync(
    process.execPath,
    ["node_modules/expo/bin/cli", "config", "--type", "introspect", "--json"],
    {
      cwd,
      env: {
        ...process.env,
        EXPO_NO_DOTENV: "1",
        EXPO_PUBLIC_APP_ENV: profile,
        NODE_ENV: "production",
        CI: "1",
      },
      encoding: "utf8",
      timeout: 30_000,
      maxBuffer: 4_000_000,
    },
  );
  assert.equal(run.status, 0, `Expo ${profile} introspection failed`);
  return JSON.parse(run.stdout);
}
const config = introspect("production");
const { ios, android } = config._internal.modResults;
const plist = ios.infoPlist;
const lan = "NSLocalNetworkUsageDescription";
const expectedLan = {
  fi: "Kehitysversio käyttää lähiverkkoa yhteyden muodostamiseen tietokoneen kehityspalvelimiin.",
  en: "This development build uses the local network to connect to development servers on your computer.",
};

function checkIosPurposes(config, development) {
  const plist = config._internal.modResults.ios.infoPlist;
  for (const [key, expected] of Object.entries(releasePurposeText.fi))
    assert.equal(plist[key], expected, `default ${key} copy`);
  assert.equal(plist[lan], development ? expectedLan.fi : undefined);
  if (development) assert.ok(plist.NSBonjourServices?.includes("_expo._tcp"));
  else assert.ok(!Object.hasOwn(plist, "NSBonjourServices"), "Release declares Bonjour services");
  assert.deepEqual(Object.keys(config.locales).sort(), ["en", "fi"]);
  for (const language of ["fi", "en"]) {
    const entry = config.locales[language];
    const { ios, android, ...common } =
      typeof entry === "string" ? JSON.parse(readFileSync(resolve(cwd, entry), "utf8")) : entry;
    // Expo merges common locale keys with each platform's overrides.
    const localized = { ...common, ...ios };
    for (const [key, expected] of Object.entries(releasePurposeText[language]))
      assert.equal(localized[key], expected, `${key} copy: ${language}`);
    assert.equal(localized[lan], development ? expectedLan[language] : undefined);
    assert.equal(android.app_name, "KeepItGreen");
  }
}
checkIosPurposes(config, false);
checkIosPurposes(introspect("development"), true);
assert.deepEqual(plist.NSAppTransportSecurity, {
  NSAllowsArbitraryLoads: false,
  NSAllowsLocalNetworking: false,
  NSAllowsArbitraryLoadsInWebContent: false,
  NSAllowsArbitraryLoadsForMedia: false,
  NSExceptionDomains: {},
});
for (const key of ["NSCameraUsageDescription", "NSLocationWhenInUseUsageDescription"])
  assert.ok(plist[key]?.trim(), `missing iOS purpose: ${key}`);
for (const key of [
  "NSMicrophoneUsageDescription",
  "NSLocationAlwaysUsageDescription",
  "NSLocationAlwaysAndWhenInUseUsageDescription",
  "NSMotionUsageDescription",
])
  assert.ok(!Object.hasOwn(plist, key), `unexpected iOS purpose: ${key}`);
assert.ok(!plist.UIBackgroundModes?.includes("location"), "iOS background location enabled");
assert.deepEqual(
  [
    ios.expoPlist.EXUpdatesEnabled,
    ios.expoPlist.EXUpdatesCheckOnLaunch,
    ios.expoPlist.EXUpdatesLaunchWaitMs,
  ],
  [false, "NEVER", 0],
);

const manifest = android.manifest.manifest;
const permissions = manifest["uses-permission"].map((item) => item.$);
assert.deepEqual(
  permissions
    .filter((p) => p["tools:node"] !== "remove")
    .map((p) => p["android:name"])
    .sort(),
  requiredAndroidPermissions,
);
for (const name of [
  "ACCESS_BACKGROUND_LOCATION",
  "FOREGROUND_SERVICE_LOCATION",
  "RECORD_AUDIO",
  "MODIFY_AUDIO_SETTINGS",
  "ACTIVITY_RECOGNITION",
  "READ_EXTERNAL_STORAGE",
  "WRITE_EXTERNAL_STORAGE",
  "SYSTEM_ALERT_WINDOW",
])
  assert.ok(
    permissions.some(
      (p) => p["android:name"] === `android.permission.${name}` && p["tools:node"] === "remove",
    ),
    `missing Android remove rule: ${name}`,
  );
assert.equal(manifest.application.length, 1);
const app = manifest.application[0];
assert.equal(app.$["android:allowBackup"], "false");
assert.equal(app.$["android:usesCleartextTraffic"], "false");
assert.ok(!app.$["android:networkSecurityConfig"], "Unreviewed cleartext override");
const meta = new Map(
  app["meta-data"].map((item) => [item.$["android:name"], item.$["android:value"]]),
);
for (const [key, value] of [
  ["ENABLED", "false"],
  ["EXPO_UPDATES_CHECK_ON_LAUNCH", "NEVER"],
  ["EXPO_UPDATES_LAUNCH_WAIT_MS", "0"],
])
  assert.equal(meta.get(`expo.modules.updates.${key}`), value);
console.log("PASS: iOS FI/EN purpose inputs and generated release settings; not a signed binary");
