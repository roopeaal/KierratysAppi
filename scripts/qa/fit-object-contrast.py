"""Fit an 8-bit linear head with distinct negative visual prototypes (no photos shipped).

Input: scored object-rank-development and object-rank-holdout JSONLs, each in
Open Images then COCO order, from score-object-holdout.py. Those are training
sets for the existing v5 heads. Neither the tiebreak nor the new contrast test
is eligible. Output: deterministic coefficients on stdout.
"""
import json
import sys
from pathlib import Path
import numpy as np


def read(path):
    return [json.loads(s) for s in Path(path).read_text().splitlines()]


def fit(rows):
    x = np.array([r["visual"] for r in rows])
    if x.shape != (len(rows), 768) or x.dtype.kind not in "iu" or np.any(np.abs(x) > 127):
        raise ValueError("invalid visual features")
    norms = np.linalg.norm(x, axis=1)
    if np.any(norms == 0):
        raise ValueError("empty visual feature")
    x = x / norms[:, None]
    outside = np.array([r["expected"] is None for r in rows])
    q = x[outside]
    # Deterministic spherical k-means. Separate common negative object forms
    # instead of learning a single mean of e.g. bowls, books and umbrellas.
    centres = [q[0]]
    for _ in range(11):
        centres.append(q[np.argmin((q @ np.stack(centres).T).max(axis=1))])
    centres = np.stack(centres)
    for _ in range(25):
        cluster = np.argmax(q @ centres.T, axis=1)
        nxt = np.stack([q[cluster == i].mean(axis=0) for i in range(len(centres))])
        centres = nxt / np.linalg.norm(nxt, axis=1)[:, None]
    labels = [r["expected"] for r in rows]
    for i, k in zip(np.flatnonzero(outside), cluster, strict=True):
        labels[i] = f"outside-{k}"
    classes = sorted(k for k in set(labels) if labels.count(k) >= 8)
    y = np.array([classes.index(k) if k in classes else -1 for k in labels])
    x, y = x[y >= 0], y[y >= 0]
    weights = len(y) / (len(classes) * np.bincount(y)[y])
    mean = np.average(x, axis=0, weights=weights)
    x -= mean
    wx = x.T * weights
    coef = np.linalg.solve(wx @ x + np.eye(768) * .35, wx @ np.eye(len(classes))[y]).T
    scale = np.abs(coef).max(axis=1) / 127
    packed = np.floor(coef / scale[:, None] + .5).astype(np.int8)
    return dict(classes=classes, scale=scale.round(9).tolist(),
                intercepts=(-(packed * scale[:, None]) @ mean).round(8).tolist(),
                hexRows=[v.tobytes().hex() for v in packed])


if __name__ == "__main__":
    if len(sys.argv) != 5:
        sys.exit("pass development OI/COCO, then historical v3 rank holdout OI/COCO")
    rows = [r for f in sys.argv[1:] for r in read(f)]
    manifests = [r for s in ("development", "holdout")
                 for r in read(Path(__file__).with_name(f"object-rank-{s}.jsonl"))]
    key = lambda r: (r["id"], r["sha256"], r["expected"])
    if list(map(key, rows)) != list(map(key, manifests)) or len({r["sha256"] for r in rows}) != len(rows):
        sys.exit("unexpected training split or duplicate; do not pass evaluation data")
    print(json.dumps(fit(rows), allow_nan=False))
