import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isContainedPath } from "./lib/contained-path.mjs";
import { stagePinnedAssets } from "./lib/stage-pinned-assets.mjs";
const root = fs.realpathSync(process.cwd()),
  out = path.resolve(process.argv[2] ?? "work/network-model-v3");
assert(isContainedPath(path.join(root, "work"), out), "isolated_model_directory");
let directory = root;
for (const part of path.relative(root, out).split(path.sep)) {
  directory = path.join(directory, part);
  if (!fs.lstatSync(directory, { throwIfNoEntry: false })) fs.mkdirSync(directory);
  assert(fs.lstatSync(directory).isDirectory() && fs.realpathSync(directory) === directory);
}
const source = path.join(root, "mobile/app/modules/local-vision/android/src/main/assets/siglip");
await stagePinnedAssets(source, out, [
  ["vision-int8.onnx", "d90cf29df7a26cd39d5c8d03c0b6c13179f03e8e905659111be3cbf54552984b"],
  ["prototypes.json", "71834617ee8fbc5100d9e174c1930a19918681ebbeb41d210aca50a385e45096"],
  ["LICENSE-APACHE2.txt", "36b9b1e1d14b30c2d3d4630e23e532e0d48ce3209ca41f555e86dbf7bbb3498a"],
  ["pillow-mit-cmu.txt", "1c277f85552757f5b48fd1fdac746e23a2ecef4f81bb5903c297cc63d209e0a8"],
]);
console.log("Pinned model and licences verified. Ready for pnpm dev:web:recognition.");
