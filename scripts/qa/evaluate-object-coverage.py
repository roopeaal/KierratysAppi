"""Compare two text indexes with ONE real quantized vision encoder; never train or tune here.

Pass a local fixture cache, model, baseline and candidate paths. To populate a fresh
cache explicitly add --download. No user/camera data is used. Do not ship test photos.

Sampling, frozen before scoring (2026-11-21): primary COCO val2017 human boxes,
single largest instance of category, noncrowd, min box edge 36px, no annotated
person, original photo license BY/BY-SA, up to five unique IDs/category in SHA256
order of "keepitgreen-20261121:{category}:{image_id}". Extra Commons titles cover
headphones and rare appliances. Supplement: distinct Commons sources selected
by title before inference, no cropping. Source/licence/credit/bytes are pinned;
tableware probe uses six disjoint seeded COCO cups and bowls each plus distinct
Commons plates, bowls, mugs and controls. For the released index plate is supported
and bowl is out of scope. "Out" asks for other for a TARGET object, even when a
different supported object is in the full scene. A lidded bowl's source also calls
it a storage jar, so an alternative is genuinely ambiguous. Keep all rows.
COCO annotations © COCO Consortium, CC BY 4.0, https://cocodataset.org/#termsofuse.
Photo licences are per image, NOT COCO's annotation licence. Flickr credits
are included where accessible, otherwise the source photo ID is retained.

Report top-1 object shape only, not material/brand, bin, calibrated accuracy
or physical-camera performance. The original wide scene can contain other
legitimate targets. Both views of each source are correlated, not extra photos.
No attempt is made to rule out exposure during upstream SigLIP2 pretraining.
"""
import argparse
import collections
import hashlib
import io
import json
import math
import re
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageOps

FIXTURES = Path(__file__).with_name("object-coverage-fixtures.json")
MODEL_SHA = "d90cf29df7a26cd39d5c8d03c0b6c13179f03e8e905659111be3cbf54552984b"
SPECIAL = {"other", "multiple-cups", "spoon-and-fork"}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def read_sample(row, cache, allow_download):
    if not re.fullmatch(r"(coco|commons)-[0-9]+", row["id"]):
        raise ValueError("invalid fixture id")
    file = cache / (row["id"] + ".jpg")
    if not file.exists() and allow_download:
        url = urlsplit(row["url"])
        if not (url.scheme == "https" and (
            (url.netloc == "s3.amazonaws.com" and url.path.startswith("/images.cocodataset.org/val2017/"))
            or (url.netloc == "upload.wikimedia.org" and url.path.startswith("/wikipedia/commons/"))
            or (url.netloc == "thumb.wikimedia.org" and url.path.startswith("/wikipedia/commons/thumb/"))
        )):
            raise ValueError("unknown fixture origin")
        req = Request(row["url"], headers={"User-Agent": "KeepItGreenPhotoQA/1 (+https://github.com/roopeaal/KierratysAppi)"})
        with build_opener(NoRedirect()).open(req, timeout=30) as response:
            raw = response.read(2_000_001)
        if len(raw) > 2_000_000 or hashlib.sha256(raw).hexdigest() != row["sha256"]:
            raise ValueError("download differs from reviewed bytes: " + row["id"])
        with file.open("xb") as target:
            target.write(raw)
    if file.is_symlink() or not file.is_file() or file.stat().st_size > 2_000_000:
        raise ValueError("invalid cache entry")
    raw = file.read_bytes()
    if hashlib.sha256(raw).hexdigest() != row["sha256"]:
        raise ValueError("fixture digest mismatch: " + row["id"])
    with Image.open(io.BytesIO(raw)) as im:
        if im.format != "JPEG" or im.width * im.height > 8_000_000:
            raise ValueError("unexpected test image type/size")
        return ImageOps.exif_transpose(im).convert("RGB")


def framing(image, box):
    # A target-centred box plus 10% context simulates careful framing, NOT an
    # object detector available to a user. Report full scenes separately.
    if not box:
        return image
    x, y, w, h = box
    return image.crop((
        max(0, math.floor(x - .1*w)), max(0, math.floor(y - .1*h)),
        min(image.width, math.ceil(x + 1.1*w)), min(image.height, math.ceil(y + 1.1*h)),
    ))


def embedding(session, image):
    pixels = np.asarray(image.resize((224, 224), Image.Resampling.BILINEAR))
    tensor = ((pixels.astype(np.float64)/255).astype(np.float32)-np.float32(.5))/np.float32(.5)
    value = session.run(["embedding"], {"pixel_values": np.transpose(tensor, (2,0,1))[None].copy()})[0].astype(np.float64).reshape(-1)
    if value.shape != (768,) or not np.isfinite(value).all() or not np.linalg.norm(value):
        raise ValueError("invalid embedding")
    return value/np.linalg.norm(value)


def index(path):
    data = json.loads(path.read_text())
    labels = data["classes"]
    vectors = np.asarray(data["vectors"], dtype=np.float64)
    if vectors.shape != (len(labels), 768) or len(set(labels)) != len(labels) or not np.isfinite(vectors).all():
        raise ValueError("invalid prototype index")
    return labels, vectors


def rank(prototypes, feature):
    labels, vectors = prototypes
    scores = vectors @ feature
    order = sorted(range(len(labels)), key=lambda i: -scores[i])
    return [labels[i] for i in order], [float(scores[i]) for i in order[:2]]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ["cache", "model", "baseline", "candidate"]:
        parser.add_argument("--"+name, type=Path, required=True)
    parser.add_argument("--fixtures", type=Path, default=FIXTURES)
    parser.add_argument("--download", action="store_true")
    args = parser.parse_args()
    if hashlib.sha256(args.model.read_bytes()).hexdigest() != MODEL_SHA:
        raise ValueError("unexpected image encoder")
    rows = json.loads(args.fixtures.read_text())
    if len({r["id"] for r in rows}) != len(rows) or len({r["sha256"] for r in rows}) != len(rows):
        raise ValueError("duplicate tests")
    old, new = index(args.baseline), index(args.candidate)
    args.cache.mkdir(parents=True, exist_ok=True)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    options.log_severity_level = 4
    session = ort.InferenceSession(str(args.model), options, providers=["CPUExecutionProvider"])
    stats = collections.defaultdict(collections.Counter)
    results = []
    for row in rows:
        image = read_sample(row, args.cache, args.download)
        scene = embedding(session, image)
        focused = embedding(session, framing(image, row["box"])) if "box" in row else scene
        for view, vector in [("framed", focused), ("full-scene", scene)]:
            (before, prior_scores), (after, new_scores) = rank(old, vector), rank(new, vector)
            expected, tier = row["label"], row["cohort"]
            # Negative pictures ask whether the model abstains (other); a
            # multi-object signal is also recorded separately, not counted correct.
            for key in [tier, "class:"+row["category"], row.get("set","primary")+"/"+tier]:
                count = stats[(view, key)]
                count["n"] += 1
                count["old_top1"] += before[0] == expected
                count["new_top1"] += after[0] == expected
                count["old_correct_now_lost"] += before[0] == expected and after[0] != expected
                count["now_specific_on_out"] += tier == "out" and before[0] in SPECIAL and after[0] not in SPECIAL
            results.append({"id":row["id"], "cohort":tier,"expected":expected,"view":view,
                            "set":row.get("set","primary"), "old":before[0],"new":after[0],
                            "oldTopTwoScores":prior_scores,"newTopTwoScores":new_scores})
    print(json.dumps({"fixtureCount":len(rows), "statistics":{"/".join(k):dict(v) for k,v in stats.items()},"predictions":results}, indent=2))


if __name__ == "__main__":
    main()
