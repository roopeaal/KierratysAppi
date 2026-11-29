import { spawnSync } from "node:child_process";
import { closeSync, lstatSync, openSync, readSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { inspectReleasePurposes } from "./ios-release-purpose-policy.mjs";

function requireDirectory(path, label) {
  if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory())
    throw new Error(`${label}: missing directory or symlink`);
}

function readPlist(path, label) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size === 0 || stat.size > 256 * 1024)
    throw new Error(`${label}: missing, empty, oversized, or not a regular file`);
  const run = spawnSync("/usr/bin/plutil", ["-convert", "json", "-o", "-", "--", path], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
    timeout: 5_000,
  });
  if (run.status !== 0) throw new Error(`${label}: could not decode plist`);
  return JSON.parse(run.stdout);
}

function main() {
  const [input] = process.argv.slice(2);
  if (process.platform !== "darwin") throw new Error("macOS plutil is required");
  if (process.argv.length !== 3 || !input || extname(resolve(input)) !== ".app")
    throw new Error("usage: node scripts/qa/check-ios-release-app.mjs /path/to/KeepItGreen.app");
  const app = resolve(input);
  requireDirectory(app, "app bundle");
  const plist = readPlist(join(app, "Info.plist"), "Info.plist");
  const [fi, en] = ["fi.lproj", "en.lproj"].map((locale) => {
    const directory = join(app, locale);
    requireDirectory(directory, locale);
    return readPlist(join(directory, "InfoPlist.strings"), `${locale}/InfoPlist.strings`);
  });
  const problems = inspectReleasePurposes(plist, fi, en);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  const appScenes =
    plist.UIApplicationSceneManifest?.UISceneConfigurations?.UIWindowSceneSessionRoleApplication;
  const defaults = Array.isArray(appScenes)
    ? appScenes.filter((scene) => scene?.UISceneConfigurationName === "Default Configuration")
    : [];
  if (defaults.length !== 1 || defaults[0].UISceneDelegateClassName !== "SceneDelegate")
    throw new Error(
      "Expected the default window scene to load the exported Objective-C SceneDelegate",
    );
  // Submission minimum from Apple's "Upcoming requirements"; do not infer
  // toolchain compatibility from a source project or the deployment target.
  const sdk = /^iphoneos(\d{2})(?:\.\d+){0,2}$/u.exec(plist.DTSDKName);
  if (
    !sdk ||
    Number(sdk[1]) < 26 ||
    !/^\d{4}$/u.test(plist.DTXcode) ||
    Number(plist.DTXcode) < 2600
  )
    throw new Error("Expected an iPhoneOS 26+ device SDK and Xcode 26+ build");
  const path = join(app, "main.jsbundle");
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size <= 36) throw new Error("Packaged Hermes bytecode missing");
  const fd = openSync(path, "r");
  try {
    const head = Buffer.alloc(36);
    if (
      readSync(fd, head, 0, head.length, 0) !== head.length ||
      head.subarray(0, 8).toString("hex") !== "c61fbc03c103191f" ||
      head.readUInt32LE(8) === 0 ||
      head.readUInt32LE(32) !== stat.size
    )
      throw new Error("Invalid or truncated packaged Hermes bytecode");
  } finally {
    closeSync(fd);
  }
  console.log(
    "PASS: bundled iOS purpose strings, foreground location, ATS, scene delegate, build SDK and Hermes header/length; signing and runtime not checked",
  );
}

try {
  main();
} catch (error) {
  // Never dump a plist, including when OS parsing or path resolution fails.
  const message =
    error.code || error instanceof SyntaxError ? "could not read app metadata" : error.message;
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}
