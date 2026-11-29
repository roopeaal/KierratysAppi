import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function rows(split) {
  return readFileSync(new URL("../qa/object-" + split + ".jsonl", import.meta.url), "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
}
function flickrPhoto(row) {
  const u = new URL(row.source);
  return u.searchParams.get("id") ?? u.pathname.split("/").filter(Boolean).at(-1).split("_")[0];
}
test("caption-labelled training and unseen tests never share original photos or historical fixtures", () => {
  const before = [
    "rank-development",
    "rank-holdout",
    "outside-holdout",
    "tiebreak-holdout",
    "contrast-holdout",
    "scene-holdout",
  ].flatMap(rows);
  const next = rows("caption-panel");
  for (const key of [(r) => r.id, (r) => r.sha256, flickrPhoto]) {
    const seen = new Set(before.filter((r) => key !== flickrPhoto || r.source).map(key));
    for (const r of next) {
      const id = key(r);
      assert.ok(id && !seen.has(id), `duplicate source: ${r.id}`);
      seen.add(id);
    }
  }
  for (const [panel, total, unknown] of [
    ["fit", 1138, 882],
    ["test", 1327, 1036],
  ]) {
    const subset = next.filter((r) => r.panel === panel);
    assert.equal(subset.length, total);
    assert.equal(subset.filter((r) => r.expected === null).length, unknown);
  }
  assert.equal(next.length, 2465);
  for (const r of next) {
    assert.match(r.id, /^coco-\d{1,6}$/u);
    assert.match(r.sha256, /^[0-9a-f]{64}$/u);
    assert.match(r.license, /^https?:\/\/creativecommons\.org\/licenses\/by(?:-sa)?\/2\.0\/?$/u);
    assert.ok(r.subset === "train2017" || (r.subset === "val2017" && r.panel === "test"));
    assert.ok(
      Number.isInteger(r.mentions) && r.mentions >= 2 && r.fraction >= 0.01 && r.fraction <= 1.01,
    );
  }
});
test("room, in-use and dish/keyboard controls are licensed and disjoint from all prior source photos", () => {
  const prior = [
    "rank-development",
    "rank-holdout",
    "outside-holdout",
    "tiebreak-holdout",
    "contrast-holdout",
  ].flatMap(rows);
  const fresh = rows("scene-holdout");
  for (const key of [(r) => r.id, (r) => r.sha256, flickrPhoto]) {
    const seen = new Set(prior.filter((r) => key !== flickrPhoto || r.source).map(key));
    for (const row of fresh) {
      const k = key(row);
      assert.ok(k && !seen.has(k), "duplicate original: " + row.id);
      seen.add(k);
    }
  }
  assert.equal(fresh.length, 1602);
  for (const [panel, supported, outside] of [
    ["room", 161, 333],
    ["in-use", 409, 521],
    ["control", 168, 10],
  ]) {
    const subset = fresh.filter((r) => r.panel === panel);
    assert.equal(subset.filter((r) => typeof r.expected === "string").length, supported);
    assert.equal(subset.filter((r) => r.expected === null).length, outside);
  }
  for (const r of fresh) {
    assert.match(r.sha256, /^[0-9a-f]{64}$/u);
    assert.match(r.license, /^https?:\/\/creativecommons\.org\/licenses\/by(?:-sa)?\/2\.0\/?$/u);
    assert.ok(r.fraction > 0 && r.fraction <= 1.01);
  }
});
test("contrast evaluation photos never occur in training, earlier evaluations or the other new panel", () => {
  const before = [
    "rank-development",
    "rank-holdout",
    "outside-holdout",
    "tiebreak-holdout",
  ].flatMap(rows);
  const fresh = rows("contrast-holdout");
  for (const key of [(r) => r.id, (r) => r.sha256, flickrPhoto]) {
    const seen = new Set(before.filter((r) => key !== flickrPhoto || r.source).map(key));
    for (const r of fresh) {
      const k = key(r);
      assert.ok(k && !seen.has(k), "duplicate fixture: " + r.id);
      seen.add(k);
    }
  }
  for (const [panel, prefix, supported, outside] of [
    ["first", "oid-", 144, 91],
    ["first", "coco-", 90, 156],
    ["clutter", "oid-", 247, 198],
    ["clutter", "coco-", 363, 257],
  ]) {
    const sub = fresh.filter((r) => r.panel === panel && r.id.startsWith(prefix));
    assert.equal(sub.filter((r) => r.expected === null).length, outside);
    assert.equal(sub.filter((r) => typeof r.expected === "string").length, supported);
  }
  assert.equal(fresh.length, 1546);
  for (const r of fresh) {
    assert.match(r.sha256, /^[0-9a-f]{64}$/u);
    assert.match(r.license, /^https?:\/\/creativecommons\.org\/licenses\/by(?:-sa)?\/2\.0\/?$/u);
    assert.ok(r.fraction > 0 && r.fraction <= 1.01);
  }
});
test("new full-frame panel has independent source photos, frozen target mix and licensed inputs", () => {
  const historical = ["rank-development", "rank-holdout", "outside-holdout"].flatMap(rows);
  const newRows = rows("tiebreak-holdout");
  for (const key of [(r) => r.id, (r) => r.sha256, flickrPhoto]) {
    const seen = new Set(historical.filter((r) => r.source).map(key));
    for (const r of newRows) {
      const k = key(r);
      assert.ok(k && !seen.has(k), "duplicate photo across splits or within the new test");
      seen.add(k);
    }
  }
  for (const [prefix, supported, outside] of [
    ["oid-", 204, 130],
    ["coco-", 147, 286],
  ]) {
    const domain = newRows.filter((r) => r.id.startsWith(prefix));
    assert.equal(domain.filter((r) => r.expected === null).length, outside);
    assert.equal(domain.filter((r) => typeof r.expected === "string").length, supported);
  }
  for (const r of newRows) {
    assert.match(r.sha256, /^[0-9a-f]{64}$/u);
    assert.match(r.license, /^https?:\/\/creativecommons\.org\/licenses\/by(?:-sa)?\/2\.0\/?$/u);
    assert.ok(r.fraction >= 0.025 && r.fraction <= 1.01);
  }
});
