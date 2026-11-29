import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import withIosSceneDelegate from "../../mobile/app/plugins/with-ios-scene-delegate.cjs";
import { inspectReleasePurposes, releasePurposeText } from "../qa/ios-release-purpose-policy.mjs";

const cli = fileURLToPath(new URL("../qa/check-ios-release-app.mjs", import.meta.url));
const validPlist = {
  CFBundleIdentifier: "fi.roopeaaltonen.kierratysappi",
  ...releasePurposeText.fi,
  NSAppTransportSecurity: {
    NSAllowsArbitraryLoads: false,
    NSAllowsLocalNetworking: false,
    NSExceptionDomains: {},
  },
};
const { fi, en } = releasePurposeText;
const camera = "NSCameraUsageDescription";
const lan = "NSLocalNetworkUsageDescription";

test("Expo mod fixes only the default application's Objective-C scene name in the shipped Swift template", {
  skip: process.platform !== "darwin",
}, async () => {
  const app = fileURLToPath(new URL("../../mobile/app/", import.meta.url));
  const config = JSON.parse(readFileSync(join(app, "app.json"), "utf8")).expo;
  assert.ok(config.plugins.includes("./plugins/with-ios-scene-delegate.cjs"));
  const templateFile = (name) =>
    execFileSync(
      "/usr/bin/tar",
      ["-xOzf", join(app, "node_modules/expo/template.tgz"), `package/ios/HelloWorld/${name}`],
      { encoding: "utf8" },
    );
  assert.match(
    templateFile("SceneDelegate.swift"),
    /@objc\(SceneDelegate\)\s+class SceneDelegate:/u,
  );
  const plist = JSON.parse(
    execFileSync("/usr/bin/plutil", ["-convert", "json", "-o", "-", "-"], {
      input: templateFile("Info.plist"),
      encoding: "utf8",
    }),
  );
  const scenes = plist.UIApplicationSceneManifest.UISceneConfigurations;
  scenes.UIWindowSceneSessionRoleApplication.push({
    UISceneConfigurationName: "Secondary",
    UISceneDelegateClassName: "SecondaryDelegate",
  });
  scenes.UIWindowSceneSessionRoleExternalDisplay = [
    { UISceneDelegateClassName: "DisplayDelegate" },
  ];
  const expected = structuredClone(plist);
  expected.UIApplicationSceneManifest.UISceneConfigurations.UIWindowSceneSessionRoleApplication[0].UISceneDelegateClassName =
    "SceneDelegate";
  const apply = async (modResults) =>
    (await withIosSceneDelegate({}).mods.ios.infoPlist({ modRequest: {}, modResults })).modResults;
  assert.deepEqual(await apply(plist), expected);
  assert.deepEqual(await apply(plist), expected);

  const custom = structuredClone(expected);
  custom.UIApplicationSceneManifest.UISceneConfigurations.UIWindowSceneSessionRoleApplication[0].UISceneDelegateClassName =
    "$(PRODUCT_MODULE_NAME).CustomDelegate";
  assert.deepEqual(await apply(structuredClone(custom)), custom);
  assert.deepEqual(await apply({}), {});
});

test("inspect packaged iOS SDK privacy declarations, including drift and missing SDK resources", {
  skip: process.platform !== "darwin",
}, () => {
  execFileSync("python3", [
    "-B",
    fileURLToPath(new URL("../qa/test-ios-privacy.py", import.meta.url)),
  ]);
});

test("accept the pinned FI/EN copy with safe or default (absent) ATS", () => {
  assert.deepEqual(inspectReleasePurposes(validPlist, fi, en), []);
  const { NSAppTransportSecurity: _, ...defaultAts } = validPlist;
  assert.deepEqual(inspectReleasePurposes(defaultAts, fi, en), []);
});

test("report all stale purpose and development networking declarations without echoing values", () => {
  const stale = "stale private contents";
  const problems = inspectReleasePurposes(
    {
      ...validPlist,
      [lan]: stale,
      NSBonjourServices: ["_expo._tcp"],
      NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
      UIBackgroundModes: ["location"],
    },
    { ...fi, [camera]: stale },
    { ...en, [lan]: stale },
  );
  assert.deepEqual(problems, [
    "Info.plist: unexpected NSLocalNetworkUsageDescription",
    "Info.plist: unexpected NSBonjourServices",
    "fi.lproj/InfoPlist.strings: missing or stale NSCameraUsageDescription",
    "en.lproj/InfoPlist.strings: unexpected NSLocalNetworkUsageDescription",
    "Info.plist: invalid background modes or background location enabled",
    "Info.plist: unexpected ATS override",
  ]);
});

test("reject a previous location promise that omitted the optional map lookup", () => {
  const key = "NSLocationWhenInUseUsageDescription";
  assert.match(fi[key], /Automaattinen osoitearvio.*karttapalvelulle/u);
  assert.match(en[key], /Automatic address estimates.*map service/u);
  assert.deepEqual(
    inspectReleasePurposes(
      validPlist,
      { ...fi, [key]: "Sijaintia ei tallenneta tai lähetetä." },
      en,
    ),
    ["fi.lproj/InfoPlist.strings: missing or stale NSLocationWhenInUseUsageDescription"],
  );
});

test("reject wrong bundle, missing localization, copy drift and unknown ATS keys", () => {
  assert.deepEqual(
    inspectReleasePurposes(
      {
        ...validPlist,
        CFBundleIdentifier: "example.app",
        NSAppTransportSecurity: { NSExceptionDomains: { "example.invalid": {} } },
      },
      null,
      { ...en, NSLocationWhenInUseUsageDescription: "" },
    ),
    [
      "fi.lproj/InfoPlist.strings: expected a plist dictionary",
      "en.lproj/InfoPlist.strings: missing or stale NSLocationWhenInUseUsageDescription",
      "Info.plist: unexpected bundle identifier",
      "Info.plist: unexpected ATS override",
    ],
  );
  assert.match(
    inspectReleasePurposes(
      { ...validPlist, NSAppTransportSecurity: { unknown: false } },
      fi,
      en,
    ).join(),
    /unexpected ATS override/,
  );
});

function strings(properties) {
  return Object.entries(properties)
    .map(([key, value]) => `"${key}" = ${JSON.stringify(value)};\n`)
    .join("");
}

test("macOS CLI reads actual binary plist and UTF-16/UTF-8 strings without changing the bundle", {
  skip: process.platform !== "darwin",
}, () => {
  using scratch = mkdtempDisposableSync(join(tmpdir(), "kig-ios-purpose-"));
  const app = join(scratch.path, "Release Fixture.app");
  mkdirSync(join(app, "fi.lproj"), { recursive: true });
  mkdirSync(join(app, "en.lproj"));
  const plist = join(app, "Info.plist");
  const writePlist = (sdk = "iphoneos26.5", xcode = "2660", sceneClass = "SceneDelegate") =>
    execFileSync("/usr/bin/plutil", ["-convert", "binary1", "-o", plist, "-"], {
      input: JSON.stringify({
        ...releasePurposeText.fi,
        CFBundleIdentifier: validPlist.CFBundleIdentifier,
        DTSDKName: sdk,
        DTXcode: xcode,
        UIApplicationSceneManifest: {
          UISceneConfigurations: {
            UIWindowSceneSessionRoleApplication: [
              {
                UISceneConfigurationName: "Default Configuration",
                UISceneDelegateClassName: sceneClass,
              },
            ],
          },
        },
      }),
    });
  writePlist();
  assert.equal(readFileSync(plist).subarray(0, 8).toString(), "bplist00");
  const fiPath = join(app, "fi.lproj", "InfoPlist.strings");
  const enPath = join(app, "en.lproj", "InfoPlist.strings");
  writeFileSync(fiPath, Buffer.from(`\uFEFF${strings(fi)}`, "utf16le"));
  const check = () =>
    spawnSync(process.execPath, [cli, app], { encoding: "utf8", timeout: 15_000 });
  const missing = check();
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /en\.lproj\/InfoPlist\.strings: missing/);
  writeFileSync(enPath, "{ malformed fixture");
  const malformed = check();
  assert.equal(malformed.status, 1);
  assert.match(malformed.stderr, /en\.lproj\/InfoPlist\.strings: could not decode plist/);
  assert.doesNotMatch(malformed.stderr, /malformed fixture/);
  writeFileSync(enPath, strings(en));
  writePlist("iphoneos26.5", "2660", "KeepItGreen.SceneDelegate");
  assert.match(check().stderr, /exported Objective-C SceneDelegate/);
  writePlist();
  assert.match(check().stderr, /bytecode missing/);
  const bundle = join(app, "main.jsbundle");
  const header = Buffer.alloc(48);
  header.write("c61fbc03c103191f", "hex");
  header.writeUInt32LE(99, 8);
  header.writeUInt32LE(header.length, 32);
  writeFileSync(bundle, header.subarray(0, -1));
  assert.match(check().stderr, /truncated packaged Hermes/);
  writeFileSync(bundle, header);
  for (const [sdk, xcode] of [
    ["iphoneos25.1", "2660"],
    ["iphonesimulator26.5", "2660"],
    ["iphoneos26.5", "1640"],
  ]) {
    writePlist(sdk, xcode);
    assert.match(check().stderr, /device SDK and Xcode/);
  }
  writePlist();
  const goodBytes = [plist, fiPath, enPath].map((file) => readFileSync(file));
  const passed = check();
  assert.equal(passed.status, 0, passed.stderr);
  assert.match(passed.stdout, /signing and runtime not checked/);
  assert.deepEqual(
    [plist, fiPath, enPath].map((file) => readFileSync(file)),
    goodBytes,
  );
  writeFileSync(enPath, strings({ ...en, [lan]: "stale bundle content" }));
  const failed = check();
  assert.equal(failed.status, 1);
  assert.match(
    failed.stderr,
    /en\.lproj\/InfoPlist\.strings: unexpected NSLocalNetworkUsageDescription/,
  );
  assert.doesNotMatch(failed.stderr, /stale bundle content/);
});
