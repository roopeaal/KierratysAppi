import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("own-server recognition is explicit, ephemeral, bounded and separate from paid inference", () => {
  const screen = read("mobile/app/src/components/network-photo-screen.tsx");
  const capture = screen.slice(screen.indexOf("const capture ="), screen.indexOf("const send ="));
  assert.doesNotMatch(capture, /client\.recognize|fetch\(|requestPhoto/);
  assert.match(capture, /preparePhotoBase64/);
  assert.match(capture, /removeCapture\(photo.uri\)/);
  assert.match(screen, /phase !== "preview"/);
  assert.match(screen, /pending.current\?\.abort/);
  assert.match(read("mobile/app/src/components/recognition-presentation.tsx"), /networkHttpNotice/);
  assert.match(screen, /networkRecipient/);
  assert.doesNotMatch(screen, /AsyncStorage|addHistoryEntry|trackTechnicalEvent|console\./);
  const worker = read("backend/data-providers/python/siglip-worker.py");
  assert.doesNotMatch(worker, /requests\.|urllib|openai|write_bytes|write_text/);
  const provider = read("backend/data-providers/src/siglip-recognition.ts");
  assert.match(provider, /12_000/);
  assert.match(provider, /SIGKILL/);
  assert.match(provider, /input.fill\(0\)/);
  const routes = read("backend/api/src/object-image-routes.ts");
  assert.match(routes, /max: 4/);
  assert.match(routes, /no-store/);
  assert.doesNotMatch(routes, /request.log|console\.|writeFile|cache\.set/);
  const legal = read("mobile/app/src/app/legal.tsx");
  assert.match(legal, /networkPhotos \? "networkPrivacyExplanation" : "localVisionPrivacy"/u);
  assert.match(legal, /networkPhotos && networkRecognitionOrigin\?\.startsWith\("http:"\)/u);
  const consentCopy = read("mobile/localization/src/network-recognition.ts");
  assert.match(consentCopy, /vain, jos hyväksyt lähetyksen/u);
  assert.match(consentCopy, /only if you confirm/u);
});

test("native photo entry passes real installed constants to the camera guard", () => {
  const screen = read("mobile/app/src/app/local-photo.tsx");
  assert.match(screen, /canUseLocalPhotoCapture\(Platform\.OS, Constants, available\)/u);
  assert.doesNotMatch(screen, /Constants\.nativeBuildVersion|Constants\.expoConfig/u);
});

test("legacy photo links redirect without camera, upload or paid provider code", () => {
  const screen = read("mobile/app/src/app/photo.tsx");
  assert.match(screen, /<Redirect href="\/local-photo" \/>/u);
  assert.doesNotMatch(screen, /useCameraPermissions|fetch\(|requestPhoto|OpenAI|CameraView/u);
});

test("native camera does not enable audio or change build versions", () => {
  const app = JSON.parse(read("mobile/app/app.json")).expo;
  const camera = app.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === "expo-camera");
  assert.equal(camera[1].recordAudioAndroid, false);
  assert.equal(camera[1].microphonePermission, false);
  assert.equal(app.ios.buildNumber, "29");
  assert.equal(app.android.versionCode, 7);
});

test("generated iOS FI/EN prompts distinguish on-device recognition from development LAN access", () => {
  execFileSync(
    process.execPath,
    [fileURLToPath(new URL("../qa/check-expo-release-config.mjs", import.meta.url))],
    { timeout: 65_000 },
  );
});

test("server startup and public exports cannot enable the removed paid implementation", () => {
  for (const path of [
    "backend/api/src/server.ts",
    "backend/api/src/config.ts",
    "backend/api/src/app.ts",
    "backend/data-providers/src/index.ts",
  ]) {
    assert.doesNotMatch(
      read(path),
      /OpenAiPhotoRecognizer|OPENAI_API_KEY|PHOTO_AI_ENABLED|registerPhotoRoutes|photoRecognizer/u,
    );
  }
  assert.doesNotMatch(read("backend/api/.env.example"), /OPENAI|PHOTO_AI/u);
  assert.doesNotMatch(read("shared/contracts/package.json"), /photo-recognition/u);
});
