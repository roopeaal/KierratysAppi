import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const rows = JSON.parse(
  readFileSync(new URL("../qa/object-coverage-fixtures.json", import.meta.url), "utf8"),
);

test("external photo QA uses separate, attributed, byte-pinned sources in both rounds", () => {
  const hashes = new Set();
  const ids = new Set();
  const endpoints = new Set();
  for (const row of rows) {
    assert.match(row.id, /^(commons|coco)-[0-9]+$/);
    assert.match(row.sha256, /^[a-f0-9]{64}$/);
    assert.match(
      row.license,
      /^https:\/\/creativecommons\.org\/(licenses\/by(-sa)?\/|publicdomain\/zero\/)/,
    );
    assert.ok(["old", "new", "out"].includes(row.cohort));
    assert.equal(row.label === "other", row.cohort === "out");
    const link = new URL(row.url);
    assert.equal(link.protocol, "https:");
    if (row.id.startsWith("coco-")) {
      assert.equal(link.host, "s3.amazonaws.com");
      assert.match(link.pathname, /^\/images\.cocodataset\.org\/val2017\/[0-9]{12}\.jpg$/);
      assert.match(
        row.source,
        /^https:\/\/www\.flickr\.com\/(photo\.gne\?id=[0-9]+|photos\/[^/]+\/[0-9]+\/?)(?:$)/,
      );
      assert.equal(row.box.length, 4);
      assert.ok(row.box.every(Number.isFinite));
      assert.ok(row.box[2] >= 36 && row.box[3] >= 36);
    } else {
      assert.ok(
        (link.host === "upload.wikimedia.org" && link.pathname.startsWith("/wikipedia/commons/")) ||
          (link.host === "thumb.wikimedia.org" &&
            link.pathname.startsWith("/wikipedia/commons/thumb/")),
      );
      assert.match(row.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      assert.ok(row.artist?.trim());
    }
    ids.add(row.id);
    hashes.add(row.sha256);
    endpoints.add(row.url);
  }
  for (const values of [ids, hashes, endpoints]) assert.equal(values.size, rows.length);
  for (const round of ["primary", "supplement"]) {
    const subset = rows.filter((row) => (row.set ?? "primary") === round);
    assert.equal(
      new Set(subset.filter((row) => row.cohort === "new").map((row) => row.label)).size,
      8,
    );
    assert.ok(subset.some((row) => row.cohort === "out"));
    assert.ok(subset.some((row) => row.cohort === "old"));
  }
  const tableware = rows.filter((row) => row.set === "tableware");
  assert.ok(tableware.some((row) => row.label === "plate" && row.cohort === "new"));
  assert.ok(tableware.some((row) => row.label === "cup" && row.cohort === "old"));
  assert.ok(tableware.some((row) => row.category === "bowl" && row.cohort === "out"));
});
