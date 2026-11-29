import { spawnSync } from "node:child_process";

const android = "http://schemas.android.com/apk/res/android:";
const bundleId = "fi.roopeaaltonen.kierratysappi";
const receiverGuard = `${bundleId}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`;
export const requiredAndroidPermissions = [
  "ACCESS_COARSE_LOCATION",
  "ACCESS_FINE_LOCATION",
  "CAMERA",
  "INTERNET",
  "VIBRATE",
].map((name) => `android.permission.${name}`);
// Merged library declarations: normal connectivity/power permissions and an
// AndroidX app-scoped receiver guard, permitted only if defined as signature.
const optionalPermissions = new Set([
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.WAKE_LOCK",
  receiverGuard,
]);

function parseXmlTree(dump) {
  const roots = [];
  const stack = [];
  for (const line of dump.split(/\r?\n/u)) {
    if (!line.trim() || /^ *N: /u.test(line)) continue;
    const element = /^( *)E: ([\w.-]+) \(line=\d+\)$/u.exec(line);
    if (element) {
      const depth = element[1].length;
      while (stack.length && stack.at(-1).depth >= depth) stack.pop();
      const node = { depth, name: element[2], attributes: new Map(), children: [] };
      (stack.at(-1)?.children ?? roots).push(node);
      stack.push(node);
      continue;
    }
    const attribute = /^( *)A: ([^\s(=]+)(?:\(0x[0-9a-f]+\))?=(.*)$/iu.exec(line);
    const current = stack.at(-1);
    if (
      !attribute ||
      !current ||
      current.depth >= attribute[1].length ||
      current.children.length ||
      current.attributes.has(attribute[2])
    )
      throw new Error("Unsupported or ambiguous aapt2 manifest output");
    current.attributes.set(attribute[2], attribute[3]);
  }
  if (roots.length !== 1 || roots[0].name !== "manifest")
    throw new Error("Expected one manifest root");
  return roots[0];
}

const attr = (node, name) => node.attributes.get(android + name);
const identifier = (raw) => /^"([A-Za-z0-9_.]+)"(?: \(Raw: "\1"\))?$/u.exec(raw)?.[1];

export function inspectAndroidReleaseManifest(dump) {
  const manifest = parseXmlTree(dump);
  const problems = [];
  if (identifier(manifest.attributes.get("package")) !== bundleId)
    problems.push("Unexpected manifest package");
  // Google Play phone-app submission floor from 2026-08-31. Inspect the
  // merged manifest in the artifact, not Expo/Gradle source configuration.
  const sdk = manifest.children.filter((node) => node.name === "uses-sdk");
  const target = sdk.length === 1 ? attr(sdk[0], "targetSdkVersion") : undefined;
  if (!/^(?:[1-9]\d{0,2}|0x[\da-f]{1,8})$/iu.test(target ?? "") || Number(target) < 36)
    problems.push("Expected one numeric targetSdkVersion of at least 36");
  if (manifest.children.some((node) => node.name === "instrumentation"))
    problems.push("Release manifest declares instrumentation");
  const apps = manifest.children.filter((node) => node.name === "application");
  if (apps.length !== 1) problems.push("Expected one application element");
  else {
    const app = apps[0];
    for (const key of ["usesCleartextTraffic", "allowBackup"])
      if (attr(app, key) !== "false") problems.push(`Application must set android:${key}=false`);
    for (const key of ["networkSecurityConfig", "backupAgent", "dataExtractionRules"])
      if (attr(app, key) !== undefined) problems.push(`Unexpected application android:${key}`);
    for (const key of ["fullBackupContent", "debuggable", "testOnly"])
      if (attr(app, key) !== undefined && attr(app, key) !== "false")
        problems.push(`Unexpected application android:${key}`);
  }
  const approved = new Set(requiredAndroidPermissions);
  const seen = new Set();
  for (const node of manifest.children.filter(({ name }) =>
    /^uses-permission(?:-|$)/u.test(name),
  )) {
    const name = identifier(attr(node, "name"));
    if (
      node.name !== "uses-permission" ||
      !name ||
      seen.has(name) ||
      attr(node, "maxSdkVersion") !== undefined ||
      attr(node, "usesPermissionFlags") !== undefined
    ) {
      problems.push("Conditional, duplicate or malformed permission declaration");
      continue;
    }
    seen.add(name);
    if (!approved.has(name) && !optionalPermissions.has(name))
      problems.push(`Unreviewed permission: ${name}`);
  }
  for (const name of approved)
    if (!seen.has(name)) problems.push(`Missing required permission: ${name}`);
  const declarations = manifest.children.filter(({ name }) => name === "permission");
  const guards = declarations.filter((node) => identifier(attr(node, "name")) === receiverGuard);
  if (declarations.length !== guards.length)
    problems.push("Unreviewed custom permission definition");
  if (
    guards.length > 1 ||
    (seen.has(receiverGuard) && guards.length !== 1) ||
    (guards.length === 1 && !/^(?:0x0*2|2)$/u.test(attr(guards[0], "protectionLevel")))
  )
    problems.push("AndroidX receiver guard must have one signature-level definition");
  return problems;
}

export function checkAndroidReleaseApk(aapt2, apk) {
  const run = spawnSync(aapt2, ["dump", "xmltree", apk, "--file", "AndroidManifest.xml"], {
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 1_000_000,
    windowsHide: true,
  });
  if (run.status !== 0 || run.stderr.trim())
    throw new Error("aapt2 could not read the APK manifest");
  const problems = inspectAndroidReleaseManifest(run.stdout);
  if (problems.length) throw new Error(problems.join("\n"));
}
