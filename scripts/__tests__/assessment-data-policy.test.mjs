import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
test("the independently licensed HSY and OFF offline snapshots retain pinned source evidence", () => {
  for (const [name, hash, count, key] of [
    [
      "hsy-guide.json",
      "9a25a61d44f8e491f17680bd3dd728364c1db1997f829bdafff43a96322d43ee",
      658,
      "items",
    ],
    [
      "off-finland-barcodes.json",
      "09bdb6aff5e617fa56e55286c44c41ca669f73a3f59306e3f68485a6a2470ddb",
      199,
      "products",
    ],
  ]) {
    const raw = read(`mobile/app/assets/data/${name}`),
      data = JSON.parse(raw);
    assert.equal(createHash("sha256").update(raw).digest("hex"), hash);
    assert.equal(data[key].length, count);
    assert.equal(new Set(data[key].map((item) => item.id ?? item.gtin)).size, count);
    assert.equal(data.checkedAt, "2026-11-16");
    assert(!/client_secret|client_id|Prosessilohko|<script/iu.test(raw));
    if (key === "items") {
      assert.equal(data.source.licence, "CC-BY-4.0");
      for (const item of data.items) {
        assert(item.fi.title.length > 0 && item.en.title.length > 0);
        assert.equal(typeof item.en.instructions, "string");
        assert(Array.isArray(item.fi.receivers) && Array.isArray(item.en.receivers));
      }
    } else {
      assert.match(data.source.licence, /ODbL-1.0.*DbCL-1.0/);
      assert.equal(data.source.scope, "source-tagged-sold-in-finland-not-complete-market");
      assert(!/packagingComponents|materialFamily|depositReturnStatus/.test(raw));
    }
  }
});
test("the camera manual barcode action shares the expanded lookup, not the five-reference image catalogue", () => {
  const local = read("mobile/app/src/app/local-photo.tsx"),
    copy = read("mobile/localization/src/local-vision.ts");
  assert.match(local, /lookupBarcode\(code, "manual", scope\)/);
  assert.match(local, /onBundledGuide=.+lookupEnteredBarcode\(gtin, "bundled-only"\)/);
  assert.match(local, /onPress=.+lookupEnteredBarcode\(code\)/);
  const shared = read("mobile/app/src/components/recognition-presentation.tsx");
  assert.match(shared, /lookupBarcode\(value, "manual"\)/);
  assert.match(shared, /testID="offline-product-manual-submit"/);
  assert.doesNotMatch(local, /offlineCatalogue\?\.lookup/);
  assert.doesNotMatch(copy, /contains 5 products|on nyt 5 tuotetta/);
});
test("native press feedback passes only the React Native pressed state", () => {
  const press = read("mobile/app/src/components/tactile-pressable.tsx");
  assert.match(press, /style\(\{ pressed: nativePressed && !props\.disabled \}\)/u);
  assert.match(press, /typeof style === "function" \? style\(state\)/u);
});

test("decorative motion is short, interruptible and never hides an answer", () => {
  const motion = read("mobile/app/src/features/accessibility/motion-context.tsx");
  for (const marker of [
    "isReduceMotionEnabled",
    "reduceMotionChanged",
    "foreground && !reduced",
    "AppState",
  ])
    assert(motion.includes(marker), marker);
  const press = read("mobile/app/src/components/tactile-pressable.tsx");
  const stamp = read("mobile/app/src/components/recycling-stamp.tsx");
  assert.match(press, /pointerDown \? "0ms"/);
  assert.match(press, /scale\.stopAnimation\(\)/);
  assert.match(stamp, /if \(!motionAllowed\) return/);
  assert.match(stamp, /stampDuration = 230/);
  assert.doesNotMatch(press + stamp, /Animated\.loop|opacity: 0\b(?!\.)|setInterval/);
  const layout = read("mobile/app/src/app/_layout.tsx");
  assert.match(layout, /name="guide" options=\{\{ animation: "none" \}\}/);
  assert.match(layout, /name="result" options=\{\{ animation: "none" \}\}/);
  const guide = read("mobile/app/src/app/guide.tsx");
  assert.match(
    guide,
    /if \(sourceItemId\) scrollRef\.current\?\.scrollTo\(\{ y: 0, animated: false \}\)/,
  );
});
