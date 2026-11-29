import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import storeReleaseSigning from "../../mobile/app/plugins/store-release-signing.cjs";

test("Play assets have the required actual PNG dimensions and channel formats", () => {
  for (const [file, w, h, type] of [
    ["play-icon.png", 512, 512, 6],
    ["play-feature-fi.png", 1024, 500, 2],
    ["play-feature-en.png", 1024, 500, 2],
  ]) {
    const data = readFileSync(new URL(`../../mobile/store/${file}`, import.meta.url));
    assert.equal(data.subarray(1, 4).toString(), "PNG");
    assert.deepEqual(
      [data.readUInt32BE(16), data.readUInt32BE(20), data[24], data[25]],
      [w, h, 8, type],
    );
    assert.ok(data.byteLength < 1024 * 1024);
  }
});

test("release never inherits Android's debug signing key; unknown templates require review", () => {
  const debug = "debug {\n  signingConfig signingConfigs.debug\n}";
  const release =
    "release {\n    // production template\n    signingConfig signingConfigs.debug\n}";
  const hardened = storeReleaseSigning([debug, release].join("\n"));
  assert.ok(hardened.startsWith(debug));
  assert.ok(hardened.endsWith("signingConfig null\n}"));
  assert.equal(storeReleaseSigning(hardened), hardened);
  assert.throws(() => storeReleaseSigning(debug));
  assert.throws(() => storeReleaseSigning([release, release].join("\n")));
});

const read = (name) => readFileSync(new URL(`../../${name}`, import.meta.url), "utf8");
test("store copy fits both consoles and ships the font authors' actual licences", () => {
  const listing = JSON.parse(read("mobile/store/listing.json"));
  assert.deepEqual(Object.keys(listing).sort(), ["en", "fi"]);
  for (const locale of Object.values(listing)) {
    for (const [field, max] of Object.entries({
      name: 30,
      subtitle: 30,
      shortDescription: 80,
      description: 4000,
      keywords: 100,
    })) {
      assert.ok(locale[field]?.length && Array.from(locale[field]).length <= max, field);
    }
    assert.ok(Buffer.byteLength(locale.keywords) <= 100);
  }
  const fonts = JSON.parse(read("mobile/app/src/theme/font-notices.json"));
  for (const family of ["ibm-plex-mono", "atkinson-hyperlegible-next"]) {
    assert.equal(
      fonts[family],
      read(`mobile/app/node_modules/@expo-google-fonts/${family}/LICENSE_FONT`)
        .replaceAll("\r\n", "\n")
        .trim(),
    );
  }
});

test("iOS staging rejects corrupt, extra or linked inputs; archive gate rejects a stale vocabulary", {
  skip: process.platform !== "darwin",
}, () => {
  const ruby = String.raw`
require 'tmpdir'
require_relative './mobile/app/modules/local-vision/ios/store-assets'
def rejects
  begin
    yield
  rescue RuntimeError
    return
  end
  raise 'negative control unexpectedly passed'
end
Dir.mktmpdir do |tmp|
  base=File.realpath(tmp)
  root=File.join(base,'target')
  src=File.join(base,'source')
  model='SiglipCandidateAssets/vision-int8-block32.mlmodelc/weights/weight.bin'
  vocab='ObjectVocabulary/prototypes.json'
  [File.join(root,'ObjectVocabulary'), File.dirname(File.join(src,model))].each{|d| FileUtils.mkdir_p(d)}
  File.write(File.join(root,vocab),'new vocab')
  File.write(File.join(src,model),'wrong')
  pins={model=>Digest::SHA256.hexdigest('model'),vocab=>Digest::SHA256.hexdigest('new vocab')}
  File.write(File.join(root,'store-assets.json'),JSON.generate(pins))
  rejects {StoreVisionAssets.stage!(root,src)}
  raise if File.exist?(File.join(root,model))
  File.write(File.join(src,model),'model')
  2.times {StoreVisionAssets.stage!(root,src)}
  extra=File.join(File.dirname(File.join(root,model)),'injected')
  File.write(extra,'extra')
  rejects {StoreVisionAssets.check!(root)}
  File.unlink(extra)
  File.symlink(File.join(root,model),extra)
  rejects {StoreVisionAssets.check!(root)}
  app=File.join(base,'Test.app')
  Dir.mkdir(app)
  File.write(File.join(app,'main.jsbundle'),'js')
  files={'KierratysSiglipCandidates.bundle/vision-int8-block32.mlmodelc/weights/weight.bin'=>'model','KierratysSiglipCandidates.bundle/prototypes.json'=>'new vocab','KierratysLocalVisionPrivacy.bundle/PrivacyInfo.xcprivacy'=>'fixture','KierratysLocalVisionModels.bundle/apple-weights-2024.txt'=>'notice'}
  files.each{|n,s| f=File.join(app,n);FileUtils.mkdir_p(File.dirname(f));File.write(f,s)}
  StoreVisionAssets.check_app!(root,app)
  File.write(File.join(app,'KierratysSiglipCandidates.bundle/prototypes.json'),'old vocab')
  rejects {StoreVisionAssets.check_app!(root,app)}
end`;
  const run = spawnSync("ruby", ["-e", ruby], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
});
