import importlib.util
from pathlib import Path
import plistlib
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("ios_privacy", Path(__file__).with_name("check-ios-privacy.py"))
policy = importlib.util.module_from_spec(spec)
spec.loader.exec_module(policy)


class ArchivePrivacy(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.app = Path(tmp.name) / "Fixture.app"
        for scope, expected in policy.REVIEWED.items():
            folder = self.app / scope
            folder.mkdir(parents=True, exist_ok=True)
            entries = []
            for item in expected:
                name, reasons = item.split(":")
                entries.append({"NSPrivacyAccessedAPIType": policy.PREFIX + name,
                                "NSPrivacyAccessedAPITypeReasons": reasons.split(",")})
            (folder / policy.NAME).write_bytes(plistlib.dumps({
                policy.ACCESS: entries, policy.TRACK: False, policy.COLLECTED: [],
            }, fmt=plistlib.FMT_BINARY))

    def test_inventory(self):
        self.assertEqual(policy.inspect(self.app), 13)
        path = self.app / "KierratysLocalVisionPrivacy.bundle" / policy.NAME
        path.unlink()
        with self.assertRaisesRegex(ValueError, "missing reviewed"):
            policy.inspect(self.app)

    def test_refuse_new_sdk(self):
        path = self.app / "NewSDK.bundle"
        path.mkdir()
        (path / policy.NAME).write_bytes((self.app / policy.NAME).read_bytes())
        with self.assertRaisesRegex(ValueError, "unreviewed"):
            policy.inspect(self.app)

    def test_drift(self):
        path = self.app / policy.NAME
        original = plistlib.loads(path.read_bytes())
        for patch in [{policy.TRACK: True}, {policy.TRACK: 0}, {policy.DOMAINS: ["example.com"]},
                      {policy.COLLECTED: [{}]}, {policy.ACCESS: []}, {policy.ACCESS: "invalid"}]:
            with self.subTest(patch=patch):
                path.write_bytes(plistlib.dumps(dict(original, **patch)))
                with self.assertRaises(ValueError):
                    policy.inspect(self.app)
        path.write_bytes(b"not a plist")
        with self.assertRaisesRegex(ValueError, "unreadable"):
            policy.inspect(self.app)


if __name__ == "__main__":
    unittest.main()
