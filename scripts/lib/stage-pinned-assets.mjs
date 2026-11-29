import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

async function verify(file, expected) {
  if (!fs.lstatSync(file).isFile() || fs.realpathSync(file) !== file) {
    throw Error(`Expected a regular file: ${path.basename(file)}`);
  }
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex") !== expected) {
    throw Error(`Checksum mismatch: ${path.basename(file)}. No existing file was replaced.`);
  }
}

// Verify the entire set before filling gaps left by an interrupted preparation.
export async function stagePinnedAssets(source, out, pins) {
  const missing = [];
  for (const [name, expected] of pins) {
    const from = path.join(source, name);
    const to = path.join(out, name);
    await verify(from, expected);
    if (fs.lstatSync(to, { throwIfNoEntry: false })) await verify(to, expected);
    else missing.push({ from, to, expected });
  }
  for (const { from, to, expected } of missing) {
    fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL | fs.constants.COPYFILE_FICLONE);
    await verify(to, expected);
  }
}
