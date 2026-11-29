"""Inspect the privacy declarations actually shipped, not the source templates.

Offline, read-only. Run with the path to the Release .app (also after export).
This checks drift against the reviewed SDK set, not the truth of disclosures,
SDK signatures, App Store approval, or actual network behaviour.
"""
import argparse
import os
from pathlib import Path
import plistlib
import re
import sys


FILE = "FileTimestamp:C617.1"
CLOCK = "SystemBootTime:35F9.1"
DEFAULTS = "UserDefaults:CA92.1"
ACCESS = "NSPrivacyAccessedAPITypes"
COLLECTED = "NSPrivacyCollectedDataTypes"
TRACK = "NSPrivacyTracking"
DOMAINS = "NSPrivacyTrackingDomains"
PREFIX = "NSPrivacyAccessedAPICategory"
NAME = "PrivacyInfo.xcprivacy"
REACT_DEPS = "Frameworks/ReactNativeDependencies.framework/ReactNativeDependencies_"
REVIEWED = {
    ".": [FILE, CLOCK, DEFAULTS],
    "ExpoConstants_privacy.bundle": [DEFAULTS],
    "ExpoSystemUI_privacy.bundle": [DEFAULTS],
    "Frameworks/ExpoFileSystem.framework/expo-file-system_ExpoFileSystem.bundle": [
        "FileTimestamp:0A2A.1,3B52.1", "DiskSpace:85F4.1,E174.1",
    ],
    "Frameworks/React.framework": [FILE, CLOCK, DEFAULTS],
    REACT_DEPS + "SocketRocket.bundle": [],
    REACT_DEPS + "boost.bundle": [FILE, CLOCK],
    REACT_DEPS + "folly.bundle": [FILE],
    REACT_DEPS + "glog.bundle": [FILE],
    "KierratysLocalVisionPrivacy.bundle": [CLOCK],
    "RNCAsyncStorage_resources.bundle": [FILE],
    "React-cxxreact_privacy.bundle": [FILE],
    "React-timing_privacy.bundle": [CLOCK],
}


def check_manifest(path, expected, tracking_optional):
    if path.is_symlink() or not path.is_file() or not 0 < path.stat().st_size <= 256 * 1024:
        raise ValueError("invalid manifest file")
    try:
        value = plistlib.loads(path.read_bytes())
    except Exception as exc:
        raise ValueError("unreadable privacy manifest") from exc
    if not isinstance(value, dict) or set(value) - {ACCESS, COLLECTED, TRACK, DOMAINS}:
        raise ValueError("unexpected privacy manifest structure")
    if (value.get(TRACK, False if tracking_optional else None) is not False
            or value.get(DOMAINS, []) != [] or value.get(COLLECTED) != []):
        raise ValueError("tracking or collection declaration changed; owner review required")
    items = value.get(ACCESS)
    if not isinstance(items, list):
        raise ValueError("missing required-reason declaration")
    found = []
    for row in items:
        if not isinstance(row, dict) or set(row) != {"NSPrivacyAccessedAPIType", "NSPrivacyAccessedAPITypeReasons"}:
            raise ValueError("invalid API declaration")
        kind, reasons = row["NSPrivacyAccessedAPIType"], row["NSPrivacyAccessedAPITypeReasons"]
        if (not isinstance(kind, str) or not kind.startswith(PREFIX)
                or not re.fullmatch("[A-Za-z]+", kind[len(PREFIX):])
                or not isinstance(reasons, list) or not reasons
                or not all(isinstance(r, str) and re.fullmatch(r"[0-9A-F]{4}\.\d+", r) for r in reasons)):
            raise ValueError("invalid API reason")
        found.append(kind[len(PREFIX):] + ":" + ",".join(sorted(reasons)))
    if sorted(found) != sorted(expected):
        raise ValueError("required API reasons changed; review actual SDK use")


def inspect(app):
    if app.suffix != ".app" or app.is_symlink() or not app.is_dir():
        raise ValueError("expected an unpacked .app")
    seen = set()
    def fail_walk(error):
        raise error
    for base, dirs, files in os.walk(app, onerror=fail_walk, followlinks=False):
        base = Path(base)
        if any((base / entry).is_symlink() for entry in dirs + files):
            raise ValueError("unexpected symlink in iOS payload")
        for name in files:
            if not name.lower().endswith(".xcprivacy"):
                continue
            scope = base.relative_to(app).as_posix()
            if name != NAME or scope not in REVIEWED:
                raise ValueError("unreviewed privacy manifest; inspect SDK change")
            check_manifest(base / name, REVIEWED[scope], scope == "RNCAsyncStorage_resources.bundle")
            seen.add(scope)
    missing = REVIEWED.keys() - seen
    if missing:
        raise ValueError("missing reviewed privacy manifest: " + ", ".join(sorted(missing)))
    return len(seen)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path)
    try:
        count = inspect(parser.parse_args().app)
    except (ValueError, OSError) as exc:
        sys.exit(str(exc) if isinstance(exc, ValueError) else "cannot inspect iOS bundle")
    print(f"PASS: {count} packaged privacy manifests match the reviewed declarations; not a runtime privacy audit")
