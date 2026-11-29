"""Fit the original two rerank heads, or the auxiliary tiebreak head.

Use only licensed source photos with known target labels. Rows contain id,
sha256, expected (null = outside), and 768 signed visual bytes from the pinned
SigLIP2 encoder. Never give this tool the evaluation shards or camera history.
The exception for --tiebreak-only is the previously published 802-photo
rank holdout, explicitly repurposed as training only for this later policy.
Writes coefficients to stdout, not pictures or identifiable features.
"""
import argparse
from collections import Counter
import json
import re
from pathlib import Path

import numpy as np


def head(path, seen, extra=None):
    rows = [json.loads(line) for p in (path, extra) if p for line in p.read_text().splitlines()]
    labels = [r["expected"] or "outside" for r in rows]
    return fit_rows(rows, labels, seen, ridge=0.25)


def fit_rows(rows, labels, seen, *, ridge):
    classes = sorted(k for k, n in Counter(labels).items() if n >= 8)
    if len(classes) < 2:
        raise ValueError("need at least two represented classes")
    for r in rows:
        key = r["sha256"]
        if not re.fullmatch(r"[0-9a-f]{64}", key) or key in seen:
            raise ValueError("invalid or duplicate training image")
        seen.add(key)
    x = np.array([r["visual"] for r in rows])
    if x.shape != (len(rows), 768) or x.dtype.kind not in "iu" or np.any(np.abs(x) > 127):
        raise ValueError("invalid encoder output")
    lengths = np.linalg.norm(x, axis=1)
    if (lengths == 0).any():
        raise ValueError("empty encoder output")
    x = x / lengths[:, None]
    y = np.array([classes.index(k) if k in classes else -1 for k in labels])
    x, y = x[y >= 0], y[y >= 0]
    frequency = np.bincount(y)
    weights = len(y) / (len(classes) * frequency[y])
    mean = np.average(x, axis=0, weights=weights)
    x -= mean
    weighted = x.T * weights
    coef = np.linalg.solve(weighted @ x + np.eye(768) * ridge, weighted @ np.eye(len(classes))[y]).T
    scale = np.abs(coef).max(axis=1) / 127
    q = np.floor(coef / scale[:, None] + .5).astype(np.int8)
    return dict(classes=classes, scale=scale.round(9).tolist(),
                intercepts=(-(q * scale[:, None]) @ mean).round(8).tolist(),
                hexRows=[row.tobytes().hex() for row in q])


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("domains", nargs=2, type=Path)
    p.add_argument("--gap", type=float)
    p.add_argument("--margin", type=float)
    p.add_argument("--tiebreak-only", action="store_true",
                   help="fit the third head from both previous rank holdouts (now development data); never use the new tiebreak holdout")
    args = p.parse_args()
    if args.tiebreak_only:
        if args.gap is not None or args.margin is not None:
            p.error("tiebreak mode only fits coefficients")
        manifest = Path(__file__).with_name("object-rank-holdout.jsonl")
        def key(row):
            return (row["id"],row["sha256"],row["expected"])
        allowed = [key(json.loads(line)) for line in manifest.read_text().splitlines()]
        inputs = [key(json.loads(line)) for path in args.domains for line in path.read_text().splitlines()]
        if allowed != inputs:
            p.error("expected exactly the historical rank holdout, Open Images then COCO, in manifest order")
        print(json.dumps(head(args.domains[0], set(), args.domains[1]), allow_nan=False))
        raise SystemExit(0)
    if not args.gap or not args.margin or not 0 < args.gap < 1 or not 0 < args.margin < 1:
        p.error("invalid development thresholds")
    seen = set()
    print(json.dumps(dict(schema=1, experts=[head(d, seen) for d in args.domains],
                          gap=args.gap, margin=args.margin), allow_nan=False))
