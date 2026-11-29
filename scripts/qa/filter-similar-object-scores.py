"""Optional sensitivity analysis: test scores first, then all training/calibration scores.

Print the conservative test subset as JSONL. A high visual cosine is a
similar-scene flag, not proof that two photographs are identical.
"""
import json
from pathlib import Path
import sys

import numpy as np


def read(path):
    return [json.loads(line) for line in Path(path).read_text().splitlines()]


def vectors(rows):
    x = np.asarray([r["visual"] for r in rows], dtype=np.float32)
    if x.shape != (len(rows), 768) or not np.isfinite(x).all():
        raise ValueError("invalid visual features")
    n = np.linalg.norm(x, axis=1, keepdims=True)
    if np.any(n == 0):
        raise ValueError("empty feature")
    return x / n


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit("pass caption test scores, then the scored reference files")
    rows = read(sys.argv[1])
    refs = [r for path in sys.argv[2:] for r in read(path)]
    if {r["sha256"] for r in rows} & {r["sha256"] for r in refs}:
        sys.exit("overlapping original photos")
    x, y = vectors(rows), vectors(refs)
    kept = 0
    for start in range(0, len(rows), 128):
        block = x[start:start+128]
        historical = (block @ y.T).max(axis=1)
        earlier = block @ x[:start+len(block)].T
        for j, v in enumerate(historical):
            i = start + j
            if v < .95 and (i == 0 or earlier[j, :i].max() < .95):
                print(json.dumps(rows[i]))
                kept += 1
    print(f"kept {kept}/{len(rows)} full frames at cosine <0.95", file=sys.stderr)
