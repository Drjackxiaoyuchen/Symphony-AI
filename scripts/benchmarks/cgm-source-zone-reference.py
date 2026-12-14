"""Independent declared-zone import outcomes using Python ZoneInfo.

The prior synthetic case list supplies only zone names and wall fields. Expected
instants are recomputed with Python, never from the implementation under test.
Run from the repository root. No network or third-party Python package is used.
"""
import hashlib
import json
import os
from pathlib import Path
import platform
import runpy
import subprocess

helpers = runpy.run_path("scripts/benchmarks/timestamp-zoneinfo-reference.py")
reference, zone_data = helpers["reference"], helpers["zone_data"]
prior_path = Path("docs/validation/cgm-local-time-zoneinfo-2026-12-11.json")
inputs = [{"zone": r["zone"], "input": r["input"]}
          for r in json.loads(prior_path.read_text())["cases"]]
expected = [{"zone": r["zone"], **reference(r["input"], r["zone"])} for r in inputs]
worker = r"""
const fs=require('node:fs');
const {parseCgmCsv}=require('./src/lib/cgm.ts');
const rows=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify({runtime:{node:process.versions.node,icu:process.versions.icu,tz:process.versions.tz},
device:Intl.DateTimeFormat().resolvedOptions().timeZone,
outputs:rows.flatMap(row=>['reject','earlier','later'].map(policy=>{
  const p=parseCgmCsv('timestamp,glucose_mmol_l\n'+row.input+',6',undefined,
    {timeZone:row.zone,repeatedTimePolicy:policy});
  return p.ok?{ok:true,instant:p.readings[0].t,interpretation:p.timestampProvenance.localTimeInterpretation,
    device:p.timestampProvenance.deviceTimeZone}:{ok:false,reasons:p.rowDiagnostics?.reasonCounts};
}))}));
"""
groups = []
for device in ("Asia/Shanghai", "America/New_York"):
    observed = json.loads(subprocess.run(
        ["node", "--import", "tsx", "-e", worker], input=json.dumps(inputs),
        env={**os.environ, "TZ": device}, text=True, capture_output=True, check=True).stdout)
    cases = []
    for index, row in enumerate(expected):
        candidates = row["possibleInstants"]
        for policy_index, policy in enumerate(("reject", "earlier", "later")):
            actual = observed["outputs"][index * 3 + policy_index]
            accepted = bool(candidates) and not (len(candidates) == 2 and policy == "reject")
            wanted = {"ok": accepted}
            if accepted:
                wanted["instant"] = candidates[-1] if policy == "later" else candidates[0]
                passed = actual == {**wanted, "device": device, "interpretation": {
                    "origin": "user-declared", "timeZone": row["zone"], "repeatedTimePolicy": policy}}
            else:
                reason = "timestamp-local-repeated" if candidates else "timestamp-local-gap"
                wanted["reason"] = reason
                passed = actual["ok"] is False and actual.get("reasons", {}).get(reason) == 1
            cases.append({"zone": row["zone"], "input": row["input"], "kind": row["kind"],
                          "policy": policy, "expected": wanted, "actual": actual, "passed": passed})
    groups.append({"deviceZone": device, "nodeRuntime": observed["runtime"], "cases": cases,
                   "accepted": sum(c["expected"]["ok"] for c in cases),
                   "held": sum(not c["expected"]["ok"] for c in cases)})
result = {"date": "2026-12-14", "syntheticOnly": True,
          "reference": {"implementation": "Python datetime/ZoneInfo fold 0/1 UTC round trips; selected policy then chooses a candidate or rejects",
                        "python": platform.python_version(),
                        "caseListSha256": hashlib.sha256(prior_path.read_bytes()).hexdigest(),
                        "databases": {z: zone_data(z) for z in sorted({r["zone"] for r in inputs})}},
          "candidateSets": len(inputs), "sourceZones": len({r["zone"] for r in inputs}),
          "groups": groups, "checks": sum(len(g["cases"]) for g in groups),
          "passed": sum(c["passed"] for g in groups for c in g["cases"]),
          "limits": "Selected synthetic import semantics, not exhaustive zone/engine conformance, source evidence, device-clock calibration or clinical validation."}
Path("docs/validation/cgm-source-zone-reference-2026-12-14.json").write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps({k: result[k] for k in ("candidateSets", "sourceZones", "checks", "passed")}))
if result["passed"] != result["checks"]:
    raise SystemExit(1)
