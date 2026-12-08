"""Offline independent timestamp cases using Python's system ZoneInfo database.

Run from the repository root with npm dependencies installed. No network or
third-party Python packages are used. The Node results do not define expectations.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
from datetime import datetime, timezone
from zoneinfo import ZoneInfo, TZPATH

SCENARIOS = {
    "UTC": ["2026-03-08T02:30:00", "2026-12-01 08:00:00.1234", "2026-12-01T08:00:00+08:00"],
    "Asia/Shanghai": ["2026-12-01T08:00:00", "2026-03-08T02:30:00", "2026-12-01T08:00:00Z"],
    "Asia/Kathmandu": ["2026-12-01T08:00:00", "2026-12-01T08:00:00.001"],
    "America/New_York": [
        "2026-03-08T01:59:59.999", "2026-03-08T02:00:00", "2026-03-08T02:30:00.123",
        "2026-03-08T02:59:59.999", "2026-03-08T03:00:00", "2026-11-01T01:30:00",
        "2026-11-01T01:30:00-04:00", "2026-11-01T01:30:00-05:00", "2026-03-08T02:30:00-05:00",
    ],
    "Europe/Berlin": ["2026-03-29T01:59:59.999", "2026-03-29T02:30:00", "2026-03-29T03:00:00", "2026-10-25T02:30:00"],
    "Australia/Lord_Howe": ["2026-10-04T01:59:59.999", "2026-10-04T02:15:00", "2026-10-04T02:30:00", "2026-04-05T01:45:00"],
    "Pacific/Apia": ["2011-12-29T12:00:00", "2011-12-30T00:00:00", "2011-12-30T12:00:00", "2011-12-31T12:00:00"],
}


def iso(value):
    return value.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def reference(value, zone):
    wall = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if wall.tzinfo is not None:
        candidates = [iso(wall)]
        kind = "explicit-offset"
    else:
        tz = ZoneInfo(zone)
        candidates = sorted({
            iso(wall.replace(tzinfo=tz, fold=fold))
            for fold in (0, 1)
            if wall.replace(tzinfo=tz, fold=fold).astimezone(timezone.utc).astimezone(tz).replace(tzinfo=None) == wall
        })
        kind = "skipped" if not candidates else "repeated" if len(candidates) == 2 else "ordinary-local"
    return {"input": value, "kind": kind, "possibleInstants": candidates,
            "expectedISO": candidates[0] if candidates else None}


def zone_data(zone):
    for root in TZPATH:
        file = Path(root) / zone
        if file.is_file():
            version = None
            for name in ("tzdata.zi", "+VERSION"):
                meta = Path(root) / name
                if meta.is_file():
                    version = meta.read_text().splitlines()[0]
                    break
            return {"source": "system TZif", "version": version, "sha256": hashlib.sha256(file.read_bytes()).hexdigest()}
    raise RuntimeError(f"No inspectable system TZif file for {zone}; do not silently change the reference database")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    worker = """
const fs=require('node:fs');
const {parseTimestamp}=require('./src/lib/tabular.ts');
const values=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify({versions:{node:process.versions.node,icu:process.versions.icu,tz:process.versions.tz},
resolvedZone:Intl.DateTimeFormat().resolvedOptions().timeZone,
outputs:values.map(input=>parseTimestamp(input)?.toISOString()??null)}));
"""
    groups = []
    for zone, values in SCENARIOS.items():
        rows = [reference(v, zone) for v in values]
        run = subprocess.run(["node", "--import", "tsx", "-e", worker], input=json.dumps(values),
                             env={**os.environ, "TZ": zone}, text=True, capture_output=True, check=True)
        observed = json.loads(run.stdout)
        for row, actual in zip(rows, observed["outputs"], strict=True):
            row["actualISO"] = actual
            row["passed"] = row["expectedISO"] == actual
        groups.append({"zone": zone, "referenceDatabase": zone_data(zone),
                       "nodeRuntime": observed["versions"], "resolvedZone": observed["resolvedZone"], "cases": rows})
    result = {"format": "symphony-timestamp-reference-v1", "date": "2026-12-08", "syntheticOnly": True,
              "reference": {"implementation": "Python datetime/zoneinfo", "python": platform.python_version(),
                            "policy": "No valid wall-clock round trip => reject; repeated local times retain the earlier legacy-Date instant. Explicit offsets define instants."},
              "groups": groups, "checks": sum(len(g["cases"]) for g in groups),
              "passed": sum(c["passed"] for g in groups for c in g["cases"]),
              "scope": "Selected timestamp semantics only, not a complete time-zone-engine equivalence or clinical validation."}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({k: result[k] for k in ("checks", "passed", "scope")}))
    if result["passed"] != result["checks"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
