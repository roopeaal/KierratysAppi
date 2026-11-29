// An unsigned AAB may be signed offline by the owner (jarsigner). Never ship
// the development key from the generated React Native template in a release.
const releaseBlock =
  /(^[ \t]*release[ \t]*\{[ \t]*\r?\n(?:[ \t]*\/\/[^\n]*\n)*[ \t]*signingConfig[ \t]+)(signingConfigs\.debug|null)(?=[ \t]*\r?$)/gm;
module.exports = function storeReleaseSigning(contents) {
  const blocks = [...contents.matchAll(releaseBlock)];
  if (blocks.length !== 1)
    throw Error("Unrecognized release signing template: review before building.");
  return contents.replace(releaseBlock, "$1null");
};
