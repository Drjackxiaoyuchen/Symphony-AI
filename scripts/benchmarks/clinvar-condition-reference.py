"""Independent raw-TSV history oracle, without importing extractor/application code.

Usage: python3 scripts/benchmarks/clinvar-condition-reference.py PATH
The prior independently extracted raw-XML cases provide exact allele/RCV contexts.
No clinical performance is measured by this deterministic source comparison.
"""
import collections
import csv
import datetime
import hashlib
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[2]
raw = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest() == "609cbcc75ccbfa71c64614b541d68309f1191c78b4299e79e3da4a0479a5301a"
cutoff = "2026-11-29"
edges = collections.defaultdict(set)
for row in csv.reader(raw.decode().splitlines()[1:], delimiter="\t"):
    previous, current, date = row
    date = datetime.datetime.strptime(date, "%d %b %Y").date().isoformat()
    edges[previous].add((None if current == "No longer reported" else current, date))


def resolve(identifier):
    current, path, visited, later = identifier, [], set(), 0
    outcome, terminal = None, None
    while outcome is None:
        if len(visited) == 32:
            outcome = "hop-limit"
            break
        if current in visited:
            outcome = "cycle"
            break
        visited.add(current)
        eligible = [x for x in edges[current] if x[1] <= cutoff]
        later += len(edges[current]) - len(eligible)
        if not eligible:
            if path:
                outcome, terminal = "replaced", "MedGen:" + current
            else:
                outcome = "after-release" if edges[current] else "unrecorded"
            break
        destinations = {x[0] for x in eligible}
        for destination in sorted(destinations, key=lambda v: v or ""):
            path.append(["MedGen:" + current, "MedGen:" + destination if destination else None,
                         sorted({d for target, d in eligible if target == destination})])
        if len(destinations) > 1:
            outcome = "ambiguous"
        elif None in destinations:
            outcome = "retired"
        else:
            current = next(iter(destinations))
    return [identifier, outcome, terminal, path, later]


# Fix the initial key set before following edges, which may introduce terminals.
keys = sorted(edges)
outcomes = [resolve(key) for key in keys]
payload = json.dumps(outcomes, separators=(",", ":")).encode()
summary = {"oldIdentifiers": len(keys), "statusCounts": dict(collections.Counter(r[1] for r in outcomes)),
           "canonicalOutcomeSha256": hashlib.sha256(payload).hexdigest()}
xml = json.loads((root / "docs/validation/clinvar-annotation-reference-2026-12-22.json").read_text())
queries = []
for case in xml["cases"]:
    if case["status"] != "matched":
        continue
    target = case["query"]["condition_id"]
    for old, status, new, path, later in outcomes:
        if status == "replaced" and new == target:
            queries.append({"query": {**case["query"], "condition_id": "MedGen:" + old},
                            "target": target, "steps": path, "classifications": case["classifications"],
                            "vcv": case["vcv"]})
output = {"format": "symphony-condition-history-independent-oracle-v1", "asOf": cutoff,
          "rawSha256": hashlib.sha256(raw).hexdigest(), "summary": summary, "queries": queries,
          "limits": "Identifier resolution and exact source-assertion reproduction, not clinical/causal validation. Queries combine current pinned alleles with recorded historical condition IDs; they are not historical patient findings."}
(root / "docs/validation/clinvar-condition-reference-2026-12-22.json").write_text(json.dumps(output, separators=(",", ":")) + "\n")
print(json.dumps({**summary, "alleleConditionQueries": len(queries)}, indent=2))
