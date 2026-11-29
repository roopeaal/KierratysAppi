"""Stage exact, observed non-deposit parts from checksum-pinned Finnish OFF input."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import runpy

PINS = {
    "candidates": "f13131764bf0b44ea558b1b07013bc053d2ced7362afdccbe39957aa76ed1c50",
    "food": "e23e28532e294dd71135e97b89a6cac0f7b707d0f2251a6075166b9008c79aed",
    "retired": "c463127ee64d9a9166ac6b13520e60cf0d1d9d2b545e9475b4bb955af25394ec",
    "holdout": "b37cd82b8a53b425fd3b7e6514ccf97eb0039cea013a231d736feeeda083f2ab",
    "mapping": "a8442d193aad7faaf9d9aa677bb0c86df5a66d8be29b6c6a42efc9e58ebf6f51",
    "base": "49c61f210c82a76e845fb2ffa321cc88da5c362a66caa32f133d3f7af1618333",
}
REVISION = "78fb4b08169339dfdd9f3d5c581715800e6dc796"
CHECKED = "2026-11-21"
CUTOFF = 1795305599
REVIEWED_VALIO = "06408430310708"
DESTINATIONS = {
    "plastic": "plastic_packaging", "carton": "carton_packaging",
    "paper": "carton_packaging", "metal": "metal_collection", "glass": "glass_packaging",
}
PAPER_TAGS = {
    "en:paper", "en:kraft-paper", "en:cardboard", "en:paperboard",
    "en:corrugated-cardboard", "en:non-corrugated-cardboard", "en:recycled-cardboard",
}
# Previously reviewed carton systems, not manufacturer or brand tags.
CARTON_TAGS = {
    "en:tetra-brik", "en:tetra-brik-aseptic", "en:tetra-rex", "en:tetra-prisma-aseptic",
    "en:tetra-top", "en:tetra-recart", "en:tetra-stelo-aseptic", "en:tetra-gemina-aseptic",
    "en:pure-pak", "en:pure-pak-classic", "en:pure-pak-sense", "xx:81-c-pap", "xx:84-c-pap",
}


def pin(kind, path):
    payload = path.read_bytes()
    if sha256(payload).hexdigest() != PINS[kind]:
        raise ValueError(f"{kind} digest changed")
    return payload


def stage(args):
    checked = {key: pin(key, getattr(args, key)) for key in PINS}
    policy = runpy.run_path(str(args.mapping))
    key_for, norm = policy["idkey"], policy["normalize"]
    shapes = {**policy["ROLE"], "fi:kartonki": "carton", "en:packet": "packet"}
    materials = {**policy["MATERIAL"], **dict.fromkeys(CARTON_TAGS, "carton")}
    conflicting = {code.zfill(14) for code in policy["CONFLICTS"]}
    holdout = set(checked["holdout"].decode().splitlines())
    retired = set(checked["retired"].decode().splitlines())
    source_rows = [json.loads(line) for line in checked["food"].splitlines()]
    counts = Counter(key_for(r["code"]) for r in source_rows)
    by_key = {k: r for r in source_rows if (k := key_for(r["code"])) and counts[k] == 1}
    base = json.loads(checked["base"])
    existing = {r["gtin"].zfill(14) for r in base["records"]}
    candidates = json.loads(checked["candidates"])["candidates"]
    if len(candidates) != 1273 or len({r["gtin14"] for r in candidates}) != 1273:
        raise ValueError("invalid candidate grain")
    if len(holdout) != 500:
        raise ValueError("holdout changed")
    outcomes = Counter()
    output = []
    for row in candidates:
        code = row["gtin14"]
        if code in existing or sha256(code.encode()).hexdigest() in holdout:
            raise ValueError("candidate overlaps benchmark or existing data")
        if code == REVIEWED_VALIO:
            outcomes["separately-corroborated"] += 1
            continue
        if code in conflicting:
            outcomes["conflicting-primary-source"] += 1
            continue
        product = by_key.get(code)
        if row["provider"] != "bundled-open-food-facts" or not product:
            outcomes["other-provider-or-no-unique-food-source"] += 1
            continue
        modified = product["last_modified_t"]
        if (code in retired or code[0] != "0" or product["obsolete"] is not False
                or type(modified) is not int or not 0 < modified <= CUTOFF):
            outcomes["inactive-or-not-consumer"] += 1
            continue
        raw = product["packagings"]
        if not 1 <= len(raw) <= 24:
            outcomes["no-bounded-structured-parts"] += 1
            continue
        role_tags = [norm(p["shape"]) for p in raw]
        roles = [shapes.get(tag) for tag in role_tags]
        # An explicitly named paper/cardboard material on a sole reported
        # part doesn't require inventing a box/label or a whole inventory.
        if (len(raw) == 1 and role_tags[0] in ("", "en:unknown")
                and norm(raw[0]["material"]) in PAPER_TAGS | CARTON_TAGS):
            roles[0] = "paper-part"
        if any(role in ("bottle", "can") for role in roles) or any(
            tag and any(token in tag for token in ("bottle", "pullo", "drink-can", "beverage-can", "pantti"))
            for tag in role_tags
        ):
            outcomes["deposit-shape"] += 1
            continue
        role_counts = Counter(roles)
        parts, routed = [], Counter()
        observed_destinations = Counter(d for d in row["destinations"] if d)
        for i, (p, role) in enumerate(zip(raw, roles, strict=True)):
            material = materials.get(norm(p["material"]))
            if not role or not material or role_counts[role] != 1:
                continue
            destination = DESTINATIONS.get(material)
            if material == "glass" and role != "jar":
                destination = None
            if destination:
                if routed[destination] >= observed_destinations[destination]:
                    continue
                routed[destination] += 1
            elif material not in ("wood", "composite"):
                continue
            parts.append(dict(shape=role, material=material,
                              evidence=f'packagings[{i}] {p["shape"]} + {p["material"]}'))
        if not routed:
            outcomes["no-matching-explicit-destination"] += 1
            continue
        if row["source"] != f'https://world.openfoodfacts.org/product/{product["code"]}':
            outcomes["source-code-spelling-mismatch"] += 1
            continue
        output.append(dict(
            gtin=product["code"], name=row["name"], jurisdiction="FI",
            checkedOn=CHECKED, coverage="partial",
            source=dict(kind="community", publisher="Open Food Facts contributors",
                        url=row["source"], revision=f"{REVISION}@{modified}",
                        licence="ODbL-1.0+DbCL-1.0", rightsUrl="https://world.openfoodfacts.org/data"),
            parts=parts,
        ))
        outcomes["admitted"] += 1
    if sum(outcomes.values()) != 1273 or not output:
        raise ValueError("incomplete admission accounting")
    merged = dict(schema=base["schema"], records=sorted(output, key=lambda r: r["gtin"].zfill(14)))
    payload = (json.dumps(merged, ensure_ascii=False, indent=2) + "\n").encode()
    with args.output.open("xb") as stream:
        stream.write(payload)
    print(json.dumps({"outcomes": outcomes, "addedParts": sum(len(r["parts"]) for r in output),
                      "sha256BeforeFormatting": sha256(payload).hexdigest()}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for field in PINS:
        parser.add_argument(f"--{field}", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    stage(parser.parse_args())
