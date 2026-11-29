"""Fit viewpoint prototypes on the original training manifests only.

Use the same four scored files, in order, as fit-object-contrast.py.
Writes compact 8-bit, mean-centred visual references (not example images).
"""
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-10)


def pack(v):
    scale = np.max(np.abs(v))
    if not np.isfinite(scale) or scale == 0:
        raise ValueError("empty or non-finite prototype")
    return np.rint(v * (127 / scale)).astype(np.int8).tobytes().hex()


def build(rows):
    raw = np.asarray([r["visual"] for r in rows])
    if (raw.shape != (len(rows), 768) or raw.dtype.kind not in "iu"
            or np.max(np.abs(raw)) > 127 or np.any(np.linalg.norm(raw, axis=1) == 0)):
        raise ValueError("bad training features")
    x = unit(raw)
    mean = x.mean(axis=0)
    x = unit(x - mean)
    labels = np.array([r["expected"] or "outside" for r in rows])
    centres = {}
    for label, count in sorted(Counter(labels).items()):
        if count < 8:
            continue
        samples = x[labels == label]
        n = min(16 if label == "outside" else 4, max(1, count // 15))
        c = [unit(samples.mean(axis=0))]
        for _ in range(1, n):
            c.append(samples[(samples @ np.stack(c).T).max(axis=1).argmin()])
        c = np.stack(c)
        for _ in range(25):
            idx = np.argmax(samples @ c.T, axis=1)
            c = np.stack([
                unit(samples[idx == i].mean(axis=0)) if (idx == i).any() else ci
                for i, ci in enumerate(c)
            ])
        centres[label] = [pack(v) for v in c]
    return dict(mean=mean.round(8).tolist(), centres=centres)


if __name__ == "__main__":
    def read(p):
        return [json.loads(line) for line in Path(p).read_text().splitlines()]

    def keys(rs):
        return [(r["id"], r["sha256"], r["expected"]) for r in rs]

    rows = [r for p in sys.argv[1:] for r in read(p)]
    manifest = [r for s in ("development", "holdout")
                for r in read(Path(__file__).with_name(f"object-rank-{s}.jsonl"))]
    if (len(sys.argv) != 5 or keys(rows) != keys(manifest)
            or len({r["sha256"] for r in rows}) != len(rows)):
        sys.exit("expected four historical training shards, never evaluation images")
    print(json.dumps(build(rows), allow_nan=False, separators=(",", ":")))
