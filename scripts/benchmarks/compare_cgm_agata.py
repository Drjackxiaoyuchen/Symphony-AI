"""Compare synthetic Symphony support to py-agata; no third-party code copied.

Run from the repo root in a separate environment with requirements-cgm-reference.txt.
Requires a locally downloaded, checksum-verified PyPI wheel; no network at run time.
"""
import argparse
import hashlib
import importlib.metadata as metadata
import json
import math
import platform
import subprocess
import warnings
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import py_agata.inspection as inspection
import py_agata.time_in_ranges as ranges
import py_agata.variability as variability

WHEEL_SHA = "eca2d82f964f5ce12f59f188770cb0d9a778b8636b9a2672654115f3b649ffb0"
FACTOR = 18.0182
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--wheel", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
args = parser.parse_args()
if metadata.version("py-agata") != "0.0.8":
    raise RuntimeError("Use py-agata 0.0.8 for this versioned comparison.")
if hashlib.sha256(args.wheel.read_bytes()).hexdigest() != WHEEL_SHA:
    raise RuntimeError("The local wheel differs from the inspected PyPI release.")
document = json.loads(subprocess.check_output(
    ["node_modules/.bin/tsx", "scripts/benchmarks/cgm-reference-cases.ts"], text=True))
results = []
metric_checks = 0
support_checks = 0
for case in document["cases"]:
    rows = sorted(case["readings"], key=lambda row: row["t"])
    times = np.array([datetime.fromisoformat(row["t"].replace("Z", "+00:00")).timestamp()
                      for row in rows])
    offsets = (times - times[0]) / 60
    if not np.all(offsets == np.floor(offsets)):
        raise RuntimeError("This exact minute-grid adapter requires aligned timestamps.")
    cadence = case["cadenceMinutes"]
    window = int(offsets[-1]) + cadence
    minute = np.arange(window)
    # Independent grid lookup; missing minutes are NaN, never interpolated.
    index = np.searchsorted(offsets, minute, side="right") - 1
    observed = minute - offsets[index] < cadence
    glucose = np.where(observed, np.array([row["v"] for row in rows])[index] * FACTOR, np.nan)
    data = pd.DataFrame({"t": pd.date_range("2026-12-01", periods=window, freq="min"),
                         "glucose": glucose})
    n = int(np.sum(observed))
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        raw_cv = float(variability.cv_glucose(data))
    # py-agata uses sample SD; Symphony uses weighted population SD.
    adjusted_cv = raw_cv * math.sqrt((n - 1) / n) if n > 1 else None
    package = {
        "meanMmolL": float(variability.mean_glucose(data) / FACTOR),
        "observedTirPct": float(ranges.time_in_given_range(
            data, float(3.9 * FACTOR), float(10 * FACTOR), True, True)),
        "coveragePct": float(100 - inspection.missing_glucose_percentage(data)),
        "rawSampleCvPct": raw_cv if math.isfinite(raw_cv) else None,
        "populationAdjustedCvPct": adjusted_cv,
        "defaultTargetTirPct": float(ranges.time_in_target(data)),
    }
    comparisons = [(key, key) for key in ("meanMmolL", "observedTirPct", "coveragePct")]
    if adjusted_cv is not None:
        comparisons.append(("cvPopulationPct", "populationAdjustedCvPct"))
    differences = {}
    for symphony_key, reference_key in comparisons:
        error = abs(case["symphony"][symphony_key] - package[reference_key])
        if error > 1e-9:
            raise AssertionError(f"{case['id']} {symphony_key}: error {error}")
        differences[symphony_key] = error
        metric_checks += 1
    assert n == case["symphony"]["observedMinutes"]
    assert window == case["symphony"]["windowMinutes"]
    support_checks += 2
    if n == 1:
        assert package["rawSampleCvPct"] is None and case["symphony"]["cvPopulationPct"] == 0
    results.append({**case, "grid": {"stepMinutes": 1, "observed": n, "missing": window - n},
                    "pyAgata": package, "absoluteErrors": differences,
                    "sampleSdWarningCount": len(caught)})
# Keep a meaningful boundary disagreement visible rather than claiming equivalence.
assert results[0]["pyAgata"]["defaultTargetTirPct"] != results[0]["symphony"]["observedTirPct"]
# The package rejects irregular timestamps unless an explicit adapter is supplied.
irregular = pd.DataFrame({"t": pd.to_datetime(["2026-12-01", "2026-12-01 00:01", "2026-12-01 00:12"], format="mixed"),
                          "glucose": [100., 120., 140.]})
try:
    variability.mean_glucose(irregular)
except Exception as error:
    grid_rejection = str(error)
    assert "homogeneous" in grid_rejection
else:
    raise AssertionError("Expected the inspected package's homogeneous-grid gate.")
report = {
    "date": datetime.now(timezone.utc).date().isoformat(), "product": "Symphony AI",
    "scope": "Synthetic, minute-aligned support-policy comparison; not clinical validation or general package equivalence.",
    "symphonySupportMethod": document["method"],
    "reference": {"package": "py-agata", "version": metadata.version("py-agata"),
                  "license": "GPL-3.0", "wheelSha256": WHEEL_SHA,
                  "repositoryMethodsInspectedAt": "d3da90ae8f1fd362598c6e8d4ea7d2f580d1fffd",
                  "installedModuleSha256": {name: hashlib.sha256(Path(module.__file__).read_bytes()).hexdigest()
                       for name, module in (("inspection", inspection), ("time_in_ranges", ranges), ("variability", variability))}},
    "environment": {"python": platform.python_version(), "platform": platform.system(),
                    "packages": sorted(f"{d.metadata['Name']}=={d.version}" for d in metadata.distributions())},
    "adapter": "One-minute left-endpoint grid with NaN for unsupported minutes. All input/support boundaries align exactly to this grid. mg/dL = mmol/L × 18.0182; explicit inclusive [3.9,10] thresholds; sample CV × sqrt((n-1)/n) gives population CV for n grid observations.",
    "passed": True, "cases": results,
    "harmonizedMetricChecks": metric_checks, "supportConservationChecks": support_checks,
    "irregularGridGate": grid_rejection,
    "limits": ["Default py-agata target thresholds/inclusivity differ and remain visible in results.",
               "Raw sample CV differs from population CV; n=1 sample CV is undefined.",
               "Grid replication is numerical support accounting, not independent biological samples or a basis for confidence intervals.",
               "No assertion about original device wear, missingness mechanism, calendar/DST agreement or sub-minute inputs.",
               "GPL package executed only in a separate validation environment; no source/weights copied or app dependency added."],
}
args.output.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
print(json.dumps({"cases": len(results), "harmonizedMetricChecks": metric_checks,
                  "supportConservationChecks": support_checks, "passed": True}))
