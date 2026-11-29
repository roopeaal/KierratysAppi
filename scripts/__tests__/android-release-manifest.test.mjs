import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  inspectAndroidReleaseManifest,
  requiredAndroidPermissions,
} from "../qa/android-release-manifest-policy.mjs";

const ns = "http://schemas.android.com/apk/res/android";
const id = "fi.roopeaaltonen.kierratysappi";
const guard = `${id}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`;
const use = (permission, tag = "uses-permission") =>
  `      E: ${tag} (line=4)\n        A: ${ns}:name(0x01010003)="${permission}" (Raw: "${permission}")`;
function tree({
  sdk = `      E: uses-sdk (line=3)\n        A: ${ns}:targetSdkVersion(0x01010270)=36`,
  permissions = requiredAndroidPermissions.map((name) => use(name)),
  declarations = "",
  app = `        A: ${ns}:allowBackup(0x01010280)=false\n        A: ${ns}:usesCleartextTraffic(0x010104ec)=false`,
} = {}) {
  return `N: android=${ns} (line=1)
  E: manifest (line=1)
    A: package="${id}" (Raw: "${id}")
${sdk}
${permissions.join("\n")}
${declarations}
      E: application (line=5)
${app}
          E: activity (line=6)
            A: ${ns}:label(0x01010001)="Child, not application"
`;
}

test("require the Play target in the actual manifest; a compile SDK is not a target SDK", () => {
  for (const sdk of [
    "",
    `      E: uses-sdk (line=3)\n        A: ${ns}:targetSdkVersion=35`,
    `      E: uses-sdk (line=3)\n        A: ${ns}:minSdkVersion=36`,
    `      E: uses-sdk (line=3)\n        A: ${ns}:targetSdkVersion="preview"`,
  ])
    assert.match(inspectAndroidReleaseManifest(tree({ sdk })).join(), /targetSdkVersion/);
  assert.deepEqual(inspectAndroidReleaseManifest(tree().replace("=36\n", "=0x24\n")), []);
});

test("accept only reviewed merged additions, including a signature receiver guard", () => {
  assert.deepEqual(inspectAndroidReleaseManifest(tree()), []);
  assert.deepEqual(
    inspectAndroidReleaseManifest(
      tree({
        permissions: [
          ...requiredAndroidPermissions,
          "android.permission.WAKE_LOCK",
          "android.permission.ACCESS_NETWORK_STATE",
          guard,
        ].map((name) => use(name)),
        declarations: `      E: permission (line=4)
        A: ${ns}:name(0x01010003)="${guard}" (Raw: "${guard}")
        A: ${ns}:protectionLevel(0x01010009)=0x00000002`,
      }),
    ),
    [],
  );
  assert.match(
    inspectAndroidReleaseManifest(
      tree({
        permissions: [...requiredAndroidPermissions, guard].map((name) => use(name)),
      }),
    ).join(),
    /signature-level/,
  );
});

test("reject defaults, resource overrides, debugging and misplaced backup flags", () => {
  assert.deepEqual(inspectAndroidReleaseManifest(tree({ app: "" })), [
    "Application must set android:usesCleartextTraffic=false",
    "Application must set android:allowBackup=false",
  ]);
  const bad = tree({
    app: `        A: ${ns}:allowBackup=true
        A: ${ns}:usesCleartextTraffic=@0x7f050001
        A: ${ns}:networkSecurityConfig=@0x7f050002
        A: ${ns}:dataExtractionRules=@0x7f050003
        A: ${ns}:debuggable=true`,
  });
  assert.equal(inspectAndroidReleaseManifest(bad).length, 5);
  const childValue = tree({ app: "" }).replace(
    ':label(0x01010001)="Child, not application"',
    ":allowBackup=false",
  );
  assert.match(
    inspectAndroidReleaseManifest(childValue).join(),
    /must set android:allowBackup=false/,
  );
});

test("reject audio and unknown permissions, conditional declarations and duplicate output", () => {
  const problems = inspectAndroidReleaseManifest(
    tree({
      permissions: [
        ...requiredAndroidPermissions
          .filter((name) => !name.endsWith(".CAMERA"))
          .map((name) => use(name)),
        use("android.permission.CAMERA", "uses-permission-sdk-23"),
        use("android.permission.RECORD_AUDIO"),
        use("android.permission.MODIFY_AUDIO_SETTINGS"),
        use("android.permission.ACCESS_BACKGROUND_LOCATION"),
      ],
    }),
  );
  assert.equal(problems.length, 5);
  assert.match(problems.join(), /Missing required permission: android\.permission\.CAMERA/);
  assert.match(
    problems.join(),
    /Unreviewed permission: android\.permission\.MODIFY_AUDIO_SETTINGS/,
  );
  assert.throws(
    () => inspectAndroidReleaseManifest(tree().replace("E: activity", "E: activity bad")),
    /Unsupported/,
  );
  assert.throws(
    () =>
      inspectAndroidReleaseManifest(
        tree({ app: `        A: ${ns}:allowBackup=false\n        A: ${ns}:allowBackup=true` }),
      ),
    /ambiguous/,
  );
});

const aapt2 = process.env.KIG_TEST_AAPT2;
const androidJar = process.env.KIG_TEST_ANDROID_JAR;
test("aapt2 compiles and the CLI reads fresh unsigned APK fixtures", {
  skip: !aapt2 || !androidJar,
}, () => {
  using scratch = mkdtempDisposableSync(join(tmpdir(), "kig-android-manifest-"));
  const manifest = join(scratch.path, "AndroidManifest.xml");
  const apk = join(scratch.path, "Release Fixture.apk");
  const cli = fileURLToPath(new URL("../qa/check-android-release-apk.mjs", import.meta.url));
  const check = (cleartext) => {
    writeFileSync(
      manifest,
      `<manifest xmlns:android="${ns}" package="${id}">
      <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="36" />
      ${requiredAndroidPermissions.map((name) => `<uses-permission android:name="${name}" />`).join("")}
      <application android:allowBackup="false" android:usesCleartextTraffic="${cleartext}" />
    </manifest>`,
    );
    execFileSync(aapt2, ["link", "-I", androidJar, "--manifest", manifest, "-o", apk], {
      timeout: 15_000,
    });
    return spawnSync(process.execPath, [cli, aapt2, apk], { encoding: "utf8", timeout: 15_000 });
  };
  const safe = check(false);
  assert.equal(safe.status, 0, safe.stderr);
  assert.match(safe.stdout, /signature and runtime not checked/);
  const unsafe = check(true);
  assert.equal(unsafe.status, 1);
  assert.match(unsafe.stderr, /must set android:usesCleartextTraffic=false/);
});
