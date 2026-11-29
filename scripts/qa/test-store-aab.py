"""Tiny synthetic ZIP and ELF fixtures; never a Play release or device result."""
import hashlib
import json
from pathlib import Path
import runpy
import struct
import tempfile
import unittest
import zipfile

check = runpy.run_path(str(Path(__file__).with_name("check-store-aab.py")))["check"]


class BundleChecks(unittest.TestCase):
    def test_positive_and_negative_controls(self):
        with tempfile.TemporaryDirectory() as scratch:
            root = Path(scratch)
            archive = root / "fixture.aab"
            data = {"vision-int8.onnx": b"model", "prototypes.json": b"current vocabulary",
                    "LICENSE-APACHE2.txt": b"model notice", "pillow-mit-cmu.txt": b"decoder notice"}
            sha = lambda name: hashlib.sha256(data[name]).hexdigest()
            (root / "manifest.json").write_text(json.dumps({"modelSha256": sha("vision-int8.onnx"), "prototypesSha256": sha("prototypes.json")}))
            for name, value in data.items():
                (root / name).write_bytes(value)
            lib = bytearray(120)
            lib[:6] = b"\x7fELF\x02\x01"
            struct.pack_into("<Q", lib, 32, 64)
            struct.pack_into("<HH", lib, 54, 56, 1)
            struct.pack_into("<IIQQQQQQ", lib, 64, 1, 0, 0, 0, 0, 0, 0, 16384)
            hermes = struct.pack("<8sI20sI", bytes.fromhex("c61fbc03c103191f"), 99, b"", 48) + bytes(12)
            entries = {"base/lib/arm64-v8a/fixture.so":lib, "base/assets/index.android.bundle":hermes,
                       "base/assets/siglip/manifest.json":(root / "manifest.json").read_bytes(),
                       "base/manifest/AndroidManifest.xml":b"manifest", "BundleConfig.pb":b"config"}
            entries.update({"base/assets/siglip/"+n:b for n,b in data.items()})
            def pack(entries):
                with zipfile.ZipFile(archive,"w") as z:
                    for name, value in entries.items():
                        z.writestr(name,value)
            pack(entries)
            check(archive, root)
            for invalid in (b"console.log(1)", hermes[:-1]):
                pack({**entries, "base/assets/index.android.bundle": invalid})
                with self.assertRaisesRegex(ValueError, "Hermes"):
                    check(archive, root)
            for key in entries:
                with self.subTest(missing_or_wrong=key), self.assertRaises((KeyError,ValueError)):
                    pack({**entries,key:b""})
                    check(archive,root)
            struct.pack_into("<Q",lib,112,4096)
            pack(entries)
            with self.assertRaisesRegex(ValueError,"16 KiB"):
                check(archive,root)


if __name__ == "__main__":
    unittest.main()
