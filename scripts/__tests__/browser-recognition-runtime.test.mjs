import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import {
  browserRecognitionRuntime,
  warmBrowserRecognition,
} from "../lib/browser-recognition-runtime.mjs";
test("Windows uses Scripts/python.exe and native paths even in directories containing spaces", () => {
  const result = browserRecognitionRuntime(
    "C:\\Users\\Student\\School Project",
    {},
    "win32",
    path.win32,
  );
  assert.equal(
    result.python,
    "C:\\Users\\Student\\School Project\\work\\siglip-server-venv\\Scripts\\python.exe",
  );
  assert.equal(result.assets, "C:\\Users\\Student\\School Project\\work\\network-model-v3");
  assert.equal(result.webOrigin, "http://localhost:8097");
});
test("POSIX uses bin/python; overrides and separate ports are explicit", () => {
  const result = browserRecognitionRuntime(
    "/repo",
    {
      SIGLIP_PYTHON: "/runtime/python",
      SIGLIP_ASSETS: "/data/model",
      WEB_AI_PORT: "8098",
      SIGLIP_PORT: "3005",
    },
    "darwin",
    path.posix,
  );
  assert.equal(result.python, "/runtime/python");
  assert.equal(result.assets, "/data/model");
  assert.equal(result.apiOrigin, "http://127.0.0.1:3005");
  assert.equal(
    browserRecognitionRuntime("/repo", {}, "darwin", path.posix).python,
    "/repo/work/siglip-server-venv/bin/python",
  );
  for (const WEB_AI_PORT of ["bad", "0", "70000", "3004"])
    assert.throws(() => browserRecognitionRuntime("/repo", { WEB_AI_PORT }));
});

test("browser startup polls cheap Metro status then warms HTML once within the same deadline", async () => {
  const origin = "http://localhost:8097";
  const requests = [];
  let cancelled = false;
  await warmBrowserRecognition(
    origin,
    async (url, deadline) => {
      requests.push(url);
      assert.ok(deadline > Date.now() && deadline <= Date.now() + 120_000);
    },
    async (url, { signal }) => {
      requests.push(url);
      assert.equal(signal.aborted, false);
      return { ok: true, body: { cancel: async () => (cancelled = true) } };
    },
  );
  assert.deepEqual(requests, [`${origin}/status`, `${origin}/local-photo`]);
  assert.equal(cancelled, true);
  await assert.rejects(
    () =>
      warmBrowserRecognition(
        origin,
        async () => {},
        async () => ({ ok: false }),
      ),
    /browser route failed/u,
  );
});
