"""Opt-in replay of licensed public holdouts, never user photos.

From the repo root, with backend/data-providers/python/requirements.txt installed:
  python scripts/qa/score-object-holdout.py --download open-images > oi.jsonl
  python scripts/qa/score-object-holdout.py --download coco > coco.jsonl

To reproduce the heads, score the separate --development manifest once per
cohort, then run fit-object-rank.py on those two JSONL files (Open Images first)
with --gap .04 --margin .025. These two heads never fit on the default holdout.
Use --outside-holdout for the independent rejection test. Credits and hashes:
object-outside-holdout.jsonl. Historical policy replay requires the original
local baseline snapshots; they are not part of this application checkout.

The later v5 tiebreak head explicitly repurposes the original v3 rank
holdout for training (--tiebreak-only on the two default score files).
Its independent evaluation set is --tiebreak-holdout.
Those 767 photos must not be used to fit or select the v5 policy.

Uses the live worker, verifies original bytes and stops on unavailability or
drift. Credits and licence URLs are in object-rank-holdout.jsonl. No photos
are written; stdout is an offline QA score file, not an API response.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.request import build_opener, HTTPRedirectHandler


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--download", action="store_true", required=True)
    p.add_argument("cohort", choices=["open-images", "coco"])
    p.add_argument("--assets", type=Path, default=Path("work/network-model-v3"))
    p.add_argument("--native-runner", type=Path,
                   help="macOS camera QA executable built from the candidate Swift sources; --assets must point to the archived KierratysSiglipCandidates.bundle")
    group = p.add_mutually_exclusive_group()
    group.add_argument("--development", action="store_true")
    group.add_argument("--household-challenge", action="store_true",
                       help="frozen uncropped COCO household pictures; do not train on this evaluation set")
    group.add_argument("--outside-holdout", action="store_true")
    group.add_argument("--caption-panel", choices=["fit","test"],
                       help="COCO caption-agreement cohort; test may never be used to train the subject head")
    group.add_argument("--contrast-panel", choices=["first","clutter"],
                       help="uncropped v6 evaluation only")
    group.add_argument("--scene-panel", choices=["room","in-use","control"],
                       help="uncropped v7 evaluation only")
    group.add_argument("--tiebreak-holdout", action="store_true",
                       help="independent full-frame evaluation; never use this split to fit the three heads")
    p.add_argument("--balanced-panel", action="store_true",
                   help="fixed 32 supported and 32 outside targets per cohort from the outside holdout, selected by digest before scoring")
    p.add_argument("--limit", type=int, choices=range(1, 856), metavar="1..855")
    p.add_argument("--only-id", action="append", default=[],
                   help="targeted diagnostic from the selected cohort, not an independent benchmark")
    args = p.parse_args()
    root = Path(__file__).resolve().parents[2]
    split = "development" if args.development else "holdout"
    manifest = Path(__file__).with_name(f"object-rank-{split}.jsonl")
    if args.household_challenge:
        if args.cohort != "coco":
            p.error("household challenge requires coco")
        manifest = Path(__file__).with_name("object-household-challenge.jsonl")
    if args.outside_holdout:
        manifest = Path(__file__).with_name("object-outside-holdout.jsonl")
    if args.tiebreak_holdout:
        manifest = Path(__file__).with_name("object-tiebreak-holdout.jsonl")
    if args.contrast_panel:
        manifest = Path(__file__).with_name("object-contrast-holdout.jsonl")
    if args.caption_panel:
        if args.cohort != "coco":
            p.error("caption panels require coco")
        manifest = Path(__file__).with_name("object-caption-panel.jsonl")
    if args.scene_panel:
        if (args.scene_panel == "control") != (args.cohort == "open-images"):
            p.error("control requires open-images; room and in-use require coco")
        manifest = Path(__file__).with_name("object-scene-holdout.jsonl")
    if args.balanced_panel and (not args.outside_holdout or args.limit):
        p.error("--balanced-panel requires --outside-holdout without --limit")
    http = build_opener(NoRedirect())
    seen = set()
    count = 0
    rows = [json.loads(line) for line in manifest.read_text().splitlines()]
    if args.contrast_panel:
        rows = [r for r in rows if r["panel"] == args.contrast_panel]
    if args.scene_panel:
        rows = [r for r in rows if r["panel"] == args.scene_panel]
    if args.caption_panel:
        rows = [r for r in rows if r["panel"] == args.caption_panel]
    if args.only_id:
        prefix = "oid-" if args.cohort == "open-images" else "coco-"
        ids = set(args.only_id)
        if (args.limit or args.balanced_panel or len(ids) != len(args.only_id) or
            not all(i.startswith(prefix) for i in ids)):
            p.error("select unique IDs in one cohort without --limit/--balanced-panel")
        rows = [r for r in rows if r["id"] in ids]
        if len(rows) != len(ids):
            p.error("selected IDs not found")
    if args.balanced_panel:
        prefix = "oid-" if args.cohort == "open-images" else "coco-"
        cohort = [r for r in rows if r["id"].startswith(prefix)]
        rows = []
        for outside in (False, True):
            candidates = sorted((r for r in cohort if (r["expected"] is None) == outside),
                                key=lambda r: r["sha256"])
            if len(candidates) < 32:
                raise ValueError("incomplete panel")
            rows.extend(candidates[:32])
    for row in rows:
        ident, sha = row["id"], row["sha256"]
        prefix, suffix = ident.split("-", 1)
        if prefix != ("oid" if args.cohort == "open-images" else "coco"):
            continue
        if prefix == "oid" and re.fullmatch("[0-9a-f]{16}", suffix):
            subset = row.get("subset", "test")
            if subset not in {"train","test","validation"}:
                raise ValueError("invalid Open Images subset")
            url = f"https://s3.amazonaws.com/open-images-dataset/{subset}/{suffix}.jpg"
        elif prefix == "coco" and re.fullmatch("[0-9]{1,6}", suffix):
            subset = row["subset"] if args.caption_panel or args.household_challenge else "train2017"
            if subset not in {"train2017","val2017"}:
                raise ValueError("invalid COCO subset")
            url = f"https://s3.amazonaws.com/images.cocodataset.org/{subset}/{int(suffix):012}.jpg"
        else:
            raise ValueError("invalid fixture ID")
        if not re.fullmatch("[0-9a-f]{64}", sha) or sha in seen:
            raise ValueError("invalid or duplicate fixture")
        seen.add(sha)
        with http.open(url, timeout=20) as resp:
            payload = resp.read(1_500_001)
        if len(payload) > 1_500_000 or hashlib.sha256(payload).hexdigest() != sha:
            raise ValueError("fixture changed: " + ident)
        if args.native_runner:
            with tempfile.TemporaryDirectory(prefix="kig-public-fixture-") as scratch:
                jpeg = Path(scratch) / "input.jpg"
                result = Path(scratch) / "observed.json"
                # NativeLocalPhotoScreen calls preparePhotoBase64 before the
                # native module; raw public JPEGs can carry ICC/EXIF unlike that input.
                prepared = subprocess.run(
                    ["node", "--input-type=module", "-e",
                     "import {readFileSync} from 'node:fs';"
                     "import {preparePhotoBase64} from './shared/contracts/src/photo-image.ts';"
                     "process.stdout.write(Buffer.from(preparePhotoBase64(readFileSync(0).toString('base64')),'base64'));"],
                    input=payload, cwd=root, capture_output=True, check=True, timeout=15,
                )
                jpeg.write_bytes(prepared.stdout)
                run = subprocess.run(
                    [args.native_runner.resolve(), "recognize", args.assets.resolve(), jpeg, result],
                    capture_output=True, timeout=60,
                )
                if run.returncode == 65 and run.stderr.strip().endswith(b"native-unavailable:failed"):
                    from io import BytesIO
                    from PIL import Image
                    with Image.open(BytesIO(payload)) as image:
                        if image.mode == "CMYK" and image.format == "JPEG":
                            # Native pinned decoder intentionally rejects four-component JPEG.
                            # Keep it in both denominators instead of silently filtering it.
                            print(json.dumps(dict(id=ident, sha256=sha, expected=row["expected"],
                                                  nativeUnavailable="four_component_jpeg")), flush=True)
                            count += 1
                            if count == args.limit:
                                break
                            continue
                if run.returncode or not result.is_file():
                    code = re.search(rb"native-unavailable:(\w+)\s*$", run.stderr)
                    category = code.group(1).decode("ascii") if code else "no-typed-result"
                    raise ValueError(f"native recognition failed on public fixture {ident}: {run.returncode}/{category}")
                out = json.loads(result.read_bytes())
                if out.get("modelId") != "google-siglip2-base224-block32-v1" or len(out.get("visual", [])) != 768:
                    raise ValueError("unexpected native model or missing visual observation")
        else:
            run = subprocess.run(
                [sys.executable, root/"backend/data-providers/python/siglip-worker.py", args.assets],
                input=payload, capture_output=True, check=True, timeout=60,
            )
            out = json.loads(run.stdout)
        print(json.dumps(dict(id=ident, sha256=sha, expected=row["expected"],
                              scores=out["scores"], visual=out["visual"])), flush=True)
        count += 1
        if count == args.limit:
            break
    sizes = {"open-images":855, "coco":608} if args.development else {"open-images":352, "coco":450}
    if args.outside_holdout:
        sizes = {"open-images":300, "coco":272}
    if args.tiebreak_holdout:
        sizes = {"open-images":334, "coco":433}
    if args.contrast_panel:
        sizes = ({"open-images":235, "coco":246} if args.contrast_panel == "first"
                 else {"open-images":445, "coco":620})
    if args.balanced_panel:
        sizes = {"open-images":64, "coco":64}
    if args.scene_panel:
        sizes = {args.cohort: {"room":494,"in-use":930,"control":178}[args.scene_panel]}
    if args.caption_panel:
        sizes = {"coco": 1138 if args.caption_panel=="fit" else 1327}
    if args.household_challenge:
        sizes = {"coco": 126}
    if count != (len(args.only_id) if args.only_id else min(args.limit or sizes[args.cohort], sizes[args.cohort])):
        raise ValueError("incomplete cohort")


if __name__ == "__main__":
    main()
