"""Check the actual Android app bundle, not an Expo export or Gradle source tree."""
import hashlib
import json
from pathlib import Path
import struct
import sys
import zipfile

ASSETS = Path(__file__).resolve().parents[2] / "mobile/app/modules/local-vision/android/src/main/assets/siglip"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_elf(buf):
    require(len(buf) >= 64 and buf[:6] == b"\x7fELF\x02\x01", "expected a little-endian 64-bit ELF")
    offset = struct.unpack_from("<Q", buf, 32)[0]
    size, count = struct.unpack_from("<HH", buf, 54)
    require(size >= 56 and 0 < count < 1024 and offset + size * count <= len(buf), "bad ELF program headers")
    loads = [struct.unpack_from("<IIQQQQQQ", buf, offset + size * i) for i in range(count)]
    loads = [entry for entry in loads if entry[0] == 1]
    require(loads and all(entry[7] >= 16384 and entry[7] & (entry[7] - 1) == 0 and (entry[2] - entry[3]) % entry[7] == 0 for entry in loads), "64-bit library is not 16 KiB compatible")


def check(path, assets=ASSETS):
    require(path.is_file() and not path.is_symlink() and path.suffix == ".aab", "expected a local .aab")
    pins = json.loads((assets / "manifest.json").read_text())
    with zipfile.ZipFile(path) as bundle:
        names = bundle.namelist()
        require(len(names) == len(set(names)), "duplicate AAB entries")
        for name in ("BundleConfig.pb", "base/manifest/AndroidManifest.xml", "base/assets/index.android.bundle"):
            require(bundle.getinfo(name).file_size > 0, "missing or empty required entry")
        js = bundle.getinfo("base/assets/index.android.bundle")
        with bundle.open(js) as stream:
            head = stream.read(36)
        # Hermes BytecodeFileHeader: magic, version, source hash, declared file length.
        require(len(head) == 36 and head[:8] == bytes.fromhex("c61fbc03c103191f") and
                0 < struct.unpack_from("<I", head, 8)[0] and
                struct.unpack_from("<I", head, 32)[0] == js.file_size and js.file_size > 36,
                "missing or truncated packaged Hermes bytecode")
        for name, key in (("vision-int8.onnx", "modelSha256"), ("prototypes.json", "prototypesSha256"), ("manifest.json", None), ("LICENSE-APACHE2.txt", None), ("pillow-mit-cmu.txt", None)):
            sha = pins[key] if key else hashlib.sha256((assets / name).read_bytes()).hexdigest()
            with bundle.open("base/assets/siglip/" + name) as stream:
                actual = hashlib.file_digest(stream, "sha256").hexdigest()
            require(actual == sha, f"wrong bundled {name}")
        libs = [name for name in names if "/lib/" in name and name.endswith(".so") and ("/arm64-v8a/" in name or "/x86_64/" in name)]
        require(any("/arm64-v8a/" in name for name in libs), "missing arm64 libraries")
        for name in libs:
            with bundle.open(name) as stream:
                check_elf(stream.read(1024 * 1024))
    print("PASS: AAB app/model assets and 64-bit ELF segments. Verify signing, generated APK ZIP alignment and device runtime separately.")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("usage (Python 3.11+): python3 scripts/qa/check-store-aab.py path/to/release.aab")
    try:
        check(Path(sys.argv[1]))
    except (ValueError, KeyError, OSError, zipfile.BadZipFile) as error:
        sys.exit(f"FAIL: {error}")
