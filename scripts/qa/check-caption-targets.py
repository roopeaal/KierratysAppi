"""Verify frozen caption labels and original photo credits against COCO 2017.

Pass the unmodified official annotations_trainval2017.zip. No network, caption
text output, image downloads or changes to the manifest. Instance boxes were
used only to select the target; inference always uses the source JPEG.
"""
import json
from pathlib import Path
import re
import sys
import zipfile


ALIASES = {
    "cup": "cup|mug", "knife": "knife|knives", "laptop": "laptop|notebook computer",
    "tv": "television|tv", "mouse": "computer mouse|mouse",
    "cell phone": "cell phone|cellphone|mobile phone|smartphone|phone",
    "hair drier": "hair dryer|hair drier", "wine glass": "wine glass|wineglass",
    "teddy bear": "teddy bear|stuffed bear", "tennis racket": "tennis racquet|tennis racket",
    "baseball glove": "baseball glove|baseball mitt", "donut": "donut|doughnut",
    "potted plant": "potted plant|houseplant", "refrigerator": "fridge|refrigerator",
}
SUPPORTED = {k: k for k in "bottle cup spoon knife fork keyboard laptop mouse remote toaster".split()}
SUPPORTED.update({"tv": "television", "cell phone": "phone", "hair drier": "hairdryer"})


def check(path):
    rows = [json.loads(line) for line in Path(__file__).with_name("object-caption-panel.jsonl").read_text().splitlines()]
    with zipfile.ZipFile(path) as archive:
        for split in ("train2017", "val2017"):
            sub = {int(r["id"][5:]): r for r in rows if r["subset"] == split}
            with archive.open(f"annotations/captions_{split}.json") as f:
                doc = json.load(f)
            licences = {r["id"]: r["url"] for r in doc["licenses"]}
            photos = {r["id"]: r for r in doc["images"] if r["id"] in sub}
            texts = {i: set() for i in sub}
            for a in doc["annotations"]:
                if a["image_id"] in sub:
                    texts[a["image_id"]].add(a["caption"].strip().lower())
            for i, r in sub.items():
                p = photos[i]
                pattern = re.compile(r"\b(?:" + ALIASES.get(r["label"], re.escape(r["label"])) + r")(?:s|es)?\b", re.I)
                mentions = sum(bool(pattern.search(text)) for text in texts[i])
                if (p["flickr_url"] != r["source"] or licences[p["license"]] != r["license"]
                        or mentions != r["mentions"] or mentions < 2 or r["expected"] != SUPPORTED.get(r["label"])):
                    raise ValueError("caption, licence or mapping drift: " + r["id"])
            print(f"{split}: verified {len(sub)} distinct caption targets")


if __name__ == "__main__":
    check(sys.argv[1])
