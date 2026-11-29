"""Fit a class-balanced visual classifier; captions supply labels, never input features.

Pass original rank development OI/COCO, original rank holdout OI/COCO, then
the scored caption fit panel. Do not supply any current evaluation panel.
"""
import json
from pathlib import Path
import runpy
import sys

QA = Path(__file__).resolve().parent


def read(path):
    return [json.loads(line) for line in Path(path).read_text().splitlines()]


def identity(rows):
    return [(r["id"], r["sha256"], r["expected"]) for r in rows]


if __name__ == "__main__":
    if len(sys.argv) != 6:
        sys.exit("pass four original scored shards followed by caption fit")
    original = [r for path in sys.argv[1:5] for r in read(path)]
    frozen = [r for part in ("development", "holdout")
              for r in read(QA / f"object-rank-{part}.jsonl")]
    new = read(sys.argv[5])
    allowed = [r for r in read(QA / "object-caption-panel.jsonl") if r["panel"] == "fit"]
    if identity(original) != identity(frozen) or identity(new) != identity(allowed):
        sys.exit("unexpected training inputs or evaluation leakage")
    labels = [r["expected"] or "background" for r in original]
    labels += [r["expected"] or "outside:" + r["label"] for r in allowed]
    fit = runpy.run_path(str(QA / "fit-object-rank.py"))["fit_rows"]
    print(json.dumps({
        "mixed": fit(original + new, labels, set(), ridge=0.7),
        "subject": fit(new, labels[len(original):], set(), ridge=1.0),
    }, allow_nan=False))
