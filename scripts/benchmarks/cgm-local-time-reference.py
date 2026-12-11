"""Offline candidate-set comparison: Python ZoneInfo defines expectations.

Includes the prior offset-free cases plus historical/sub-minute/large shifts.
No original personal data, network access or third-party Python packages.
"""
import argparse
import json
import os
from pathlib import Path
import platform
import runpy
import subprocess

helpers = runpy.run_path("scripts/benchmarks/timestamp-zoneinfo-reference.py")
reference, zone_data = helpers["reference"], helpers["zone_data"]
prior = json.loads(Path("docs/validation/timestamp-zoneinfo-2026-12-08.json").read_text())
cases = [(group["zone"], case["input"]) for group in prior["groups"] for case in group["cases"]
         if case["kind"] != "explicit-offset"]
cases += [
    ("Europe/Paris", "1910-01-01T12:00:00.1234"),
    ("Europe/Paris", "1911-03-10T23:55:00"),
    ("Africa/Monrovia", "1972-01-07T00:30:00"),
    ("Pacific/Kwajalein", "1969-09-30T12:30:00"),
    ("Pacific/Kiritimati", "1994-12-31T12:00:00"),
    ("Europe/Kyiv", "1990-07-01T01:30:00"),
    ("Europe/Dublin", "1971-10-31T02:30:00"),
    ("America/St_Johns", "2026-11-01T01:30:00"),
    ("Antarctica/Casey", "2019-03-17T01:30:00"),
    ("UTC", "0100-01-01T00:00:00.001"),
    ("Pacific/Kiritimati", "9999-12-31T23:59:59.999"),
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    rows = [{"zone": zone, **reference(text, zone)} for zone, text in cases]
    worker = """
const fs=require('node:fs');
const {createWallTimeResolver}=require('./src/lib/cgm-local-time-audit.ts');
const rows=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify({runtime:{node:process.versions.node,icu:process.versions.icu,tz:process.versions.tz},
outputs:rows.map(row=>createWallTimeResolver(row.zone).candidates(row.input))}));
"""
    observed = json.loads(subprocess.run(["node", "--import", "tsx", "-e", worker], input=json.dumps(rows),
                          env={**os.environ, "TZ": "UTC"}, text=True, capture_output=True, check=True).stdout)
    for row, actual in zip(rows, observed["outputs"], strict=True):
        row["actualCandidates"] = actual
        row["passed"] = actual == row["possibleInstants"]
    result = {"date": "2026-12-11", "syntheticOnly": True,
              "reference": {"implementation": "Python datetime/ZoneInfo, fold 0/1 UTC round-trip candidate sets",
                            "python": platform.python_version(), "databases": {z: zone_data(z) for z, _ in cases}},
              "nodeRuntime": observed["runtime"], "cases": rows, "checks": len(rows),
              "passed": sum(row["passed"] for row in rows),
              "classifications": {kind: sum(row["kind"] == kind for row in rows) for kind in ("ordinary-local", "repeated", "skipped")},
              "limits": "Selected millisecond candidate semantics, not all-zone conformance, source-zone verification or device-clock synchronization."}
    args.output.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps({key: result[key] for key in ("checks", "passed", "classifications")}))
    if result["passed"] != result["checks"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
