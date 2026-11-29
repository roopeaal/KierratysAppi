import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const qa = new URL("../qa/", import.meta.url);
const name = "object-household-challenge.jsonl";
const rows = (file) =>
  readFileSync(new URL(file, qa), "utf8")
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line));
test("the locked household challenge separates the chosen subject from other objects in the scene", () => {
  const r = rows(name);
  assert.equal(r.length, 126);
  assert.equal(r.filter((x) => !x.sameSceneAs).length, 125);
  assert.equal(r.filter((x) => x.expected !== null).length, 77);
  assert.equal(r.filter((x) => x.screen === "outside-no-other-salient-form").length, 11);
  const seen = new Set();
  for (const x of r) {
    assert.match(x.id, /^coco-\d{1,6}$/u);
    assert.match(x.sha256, /^[0-9a-f]{64}$/u);
    assert.ok(!seen.has(x.sha256));
    seen.add(x.sha256);
    assert.ok(["train2017", "val2017"].includes(x.subset));
    assert.match(x.license, /^https?:\/\/creativecommons\.org\/licenses\/(?:by|by-sa)\/2\.0\/$/u);
    assert.match(x.source, /^https?:\/\/[\w.-]+\.staticflickr\.com\//u);
    assert.ok(Number.isInteger(x.mentions) && x.mentions >= 1 && x.fraction > 0 && x.fraction <= 1);
    if (x.expected !== null) {
      assert.equal(x.screen, "named-target");
      assert.ok(x.annotatedSupported.includes(x.expected));
    } else if (x.annotatedSupported.length)
      assert.equal(x.screen, "outside-with-supported-annotation");
    else assert.ok(["outside-no-other-salient-form", "outside-indeterminate"].includes(x.screen));
    if (x.sameSceneAs) assert.ok(r.some((y) => y.id === x.sameSceneAs && !y.sameSceneAs));
  }
  const ids = new Set(r.map((x) => x.id)),
    flickrId = (x) => x.source?.split("/").at(-1)?.split("_")[0];
  const original = new Set(r.map(flickrId));
  assert.equal(ids.size, r.length);
  assert.equal(original.size, r.length);
  for (const f of readdirSync(qa).filter(
    (n) => n !== name && n.startsWith("object-") && n.endsWith(".jsonl"),
  )) {
    for (const x of rows(f)) {
      assert.ok(
        !ids.has(x.id) && !seen.has(x.sha256) && !original.has(flickrId(x)),
        `reused historical photo in ${f}`,
      );
    }
  }
});
