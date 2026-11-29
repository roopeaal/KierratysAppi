"""Time six local ONNX worker calls on one pinned public, uncropped JPEG; no server."""
import argparse
import contextlib
import hashlib
import importlib.util
import io
import json
import os
import platform
import resource
import statistics
import subprocess
import sys
import time
from pathlib import Path
from unittest.mock import patch


def current_rss_mib():
    kb = subprocess.check_output(["/bin/ps", "-o", "rss=", "-p", str(os.getpid())])
    return round(int(kb) / 1024, 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assets", type=Path, help="directory holding the pinned ONNX model and prototypes")
    parser.add_argument("jpeg", type=Path, help="original coco-522418 from the household challenge")
    args = parser.parse_args()
    if sys.platform != "darwin":
        parser.error("This benchmark uses the macOS definitions of ps RSS and ru_maxrss.")
    qa = Path(__file__).resolve().parent
    with (qa / "object-household-challenge.jsonl").open() as manifest:
        fixture = next(row for row in map(json.loads, manifest) if row["id"] == "coco-522418")
    with args.jpeg.open("rb") as source:
        photo = source.read(1_000_001)
    if len(photo) > 1_000_000 or hashlib.sha256(photo).hexdigest() != fixture["sha256"]:
        parser.error("Expected the unchanged, pinned public fixture.")
    worker_path = qa.parents[1] / "backend/data-providers/python/siglip-worker.py"
    spec = importlib.util.spec_from_file_location("kig_worker", worker_path)
    worker = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(worker)
    runs = []
    prior = None
    with patch.object(sys, "argv", [str(worker_path), str(args.assets)]):
        for _ in range(6):
            with io.TextIOWrapper(io.BytesIO(photo)) as stream, patch.object(sys, "stdin", stream):
                with contextlib.redirect_stdout(io.StringIO()) as captured:
                    start = time.perf_counter_ns()
                    worker.main()
                    elapsed_ms = (time.perf_counter_ns() - start) / 1e6
                digest = hashlib.sha256(captured.getvalue().encode()).digest()
            if prior is not None and digest != prior:
                raise RuntimeError("Worker output changed for the same fixture.")
            prior = digest
            runs.append({"ms": round(elapsed_ms, 1), "rss_mib": current_rss_mib()})
    time.sleep(1)
    print(json.dumps({
        "host": f"macOS {platform.machine()}", "fixture": fixture["id"], "sha256": fixture["sha256"],
        "runs": runs, "warm_median_ms": statistics.median(row["ms"] for row in runs[1:]),
        "peak_rss_mib": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024**2, 2),
        "one_second_idle_rss_mib": current_rss_mib(),
    }))


if __name__ == "__main__":
    main()
