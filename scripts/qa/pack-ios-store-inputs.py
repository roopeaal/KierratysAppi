"""Build a portable *local* input kit. No old app, signature, QA or signing keys."""
from pathlib import Path
import hashlib
import json
import shutil
import subprocess
import sys
import zipfile

repo = Path(__file__).resolve().parents[2]
root = repo / "mobile/app/modules/local-vision/ios"
out = repo / "work/store-ios-inputs.zip"
pins = json.loads((root / "store-assets.json").read_text())
subprocess.run(["ruby", str(root / "store-assets.rb"), "--check"], check=True)
out.parent.mkdir(exist_ok=True)
if out.parent.resolve() != out.parent or out.is_symlink():
    sys.exit("Expected a regular local work directory and output")
if not out.exists():
    if shutil.disk_usage(out.parent).free < 1024**3:
        sys.exit("Leave at least 1 GiB free before creating this optional kit")
    with zipfile.ZipFile(out, "x", compression=zipfile.ZIP_STORED) as z:
        for name in sorted(pins):
            z.write(root / name, name)
with zipfile.ZipFile(out) as z:
    if sorted(z.namelist()) != sorted(pins):
        sys.exit("Unexpected kit inventory; existing archive not overwritten")
    for name, sha in pins.items():
        with z.open(name) as stream:
            digest = hashlib.sha256()
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
            if digest.hexdigest() != sha:
                sys.exit("Kit does not match pinned inputs: " + name)
print(f"Verified {len(pins)} declared files in work/store-ios-inputs.zip; not an installable app.")
