import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { stagePinnedAssets } from "../lib/stage-pinned-assets.mjs";

function setup(t) {
  const fixture = fs.mkdtempDisposableSync(path.join(os.tmpdir(), "kig-stage-"));
  t.after(() => fixture.remove());
  const root = fs.realpathSync(fixture.path);
  const source = path.join(root, "source");
  const out = path.join(root, "out");
  fs.mkdirSync(source);
  fs.mkdirSync(out);
  const pins = ["model", "licence"].map((name) => {
    fs.writeFileSync(path.join(source, name), name);
    return [name, createHash("sha256").update(name).digest("hex")];
  });
  return { source, out, run: () => stagePinnedAssets(source, out, pins) };
}

test("preparation fills a partial model and preserves matching files on repeat", async (t) => {
  const { out, run } = setup(t);
  const existing = path.join(out, "model");
  fs.writeFileSync(existing, "model");
  fs.utimesSync(existing, 100, 100);
  await run();
  await run();
  assert.equal(fs.statSync(existing).mtimeMs, 100000);
  assert.equal(fs.readFileSync(path.join(out, "licence"), "utf8"), "licence");
});

test("a differing destination or damaged source fails before any missing file is copied", async (t) => {
  const { source, out, run } = setup(t);
  const licence = path.join(out, "licence");
  fs.writeFileSync(licence, "different");
  await assert.rejects(run(), /Checksum mismatch: licence/);
  assert.equal(fs.readFileSync(licence, "utf8"), "different");
  assert.equal(fs.existsSync(path.join(out, "model")), false);
  fs.writeFileSync(licence, "licence");
  fs.writeFileSync(path.join(source, "model"), "damaged");
  await assert.rejects(run(), /Checksum mismatch: model/);
  assert.equal(fs.existsSync(path.join(out, "model")), false);
});
