import { lstatSync } from "node:fs";
import { extname, resolve } from "node:path";
import { checkAndroidReleaseApk } from "./android-release-manifest-policy.mjs";

try {
  const [tool, candidate] = process.argv.slice(2);
  if (process.argv.length !== 4 || extname(candidate).toLowerCase() !== ".apk")
    throw new Error(
      "usage: node scripts/qa/check-android-release-apk.mjs /path/to/aapt2 /path/to/app.apk",
    );
  const aapt2 = resolve(tool);
  const apk = resolve(candidate);
  if (![aapt2, apk].every((file) => lstatSync(file, { throwIfNoEntry: false })?.isFile()))
    throw new Error("Expected a local aapt2 executable and a regular APK file");
  checkAndroidReleaseApk(aapt2, apk);
  console.log(
    "PASS: merged Android permissions, backup and cleartext policy; signature and runtime not checked",
  );
} catch (error) {
  console.error(`FAIL: ${error.code ? "could not access candidate or tool" : error.message}`);
  process.exitCode = 1;
}
