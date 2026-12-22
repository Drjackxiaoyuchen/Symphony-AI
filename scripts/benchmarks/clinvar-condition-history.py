"""Pin the official phenotype-ID history; no application matcher is imported.

Usage: python3 scripts/benchmarks/clinvar-condition-history.py PATH [--download]
The live URL changes daily; a different hash must be reviewed as a new source.
"""
import argparse
import csv
import datetime as dt
import hashlib
import io
import json
from pathlib import Path
import re
import urllib.request

URL = "https://ftp.ncbi.nlm.nih.gov/pub/clinvar/ConceptID_history.txt"
SHA = "609cbcc75ccbfa71c64614b541d68309f1191c78b4299e79e3da4a0479a5301a"
ROOT = Path(__file__).resolve().parents[2]


def main():
    ap = argparse.ArgumentParser(__doc__)
    ap.add_argument("path", type=Path)
    ap.add_argument("--download", action="store_true")
    args = ap.parse_args()
    if args.download:
        args.path.parent.mkdir(parents=True, exist_ok=True)
        args.path.write_bytes(urllib.request.urlopen(URL, timeout=60).read())
    raw = args.path.read_bytes()
    assert len(raw) == 1538910 and hashlib.sha256(raw).hexdigest() == SHA
    reader = csv.DictReader(io.StringIO(raw.decode()), delimiter="\t")
    assert reader.fieldnames == ["Previous ConceptID", "Current ConceptID", "Date Of Action"]
    rows = list(reader)
    actions = set()
    for r in rows:
        old, new = r[reader.fieldnames[0]], r[reader.fieldnames[1]]
        assert re.fullmatch(r"C(?:N)?\d{4,10}", old)
        assert new == "No longer reported" or re.fullmatch(r"C(?:N)?\d{4,10}", new)
        day = dt.datetime.strptime(r[reader.fieldnames[2]], "%d %b %Y").date().isoformat()
        actions.add((old, None if new == "No longer reported" else new, day))
    actions = sorted(actions, key=lambda x: (x[0], x[1] or "", x[2]))
    cutoff = json.loads((ROOT / "src/data/clinvar-release-subset.json").read_text())["source"]["xmlReleaseDate"]
    data = {
        "source": {
            "id": "clinvar-concept-history-2026-12-22",
            "url": URL,
            "documentationUrl": "https://ftp.ncbi.nlm.nih.gov/pub/clinvar/README.txt",
            "termsUrl": "https://www.ncbi.nlm.nih.gov/clinvar/docs/submission_get_started/",
            "accessDate": "2026-12-22",
            "lastModifiedUtc": "2026-12-22T15:14:02Z",
            "rawBytes": len(raw), "rawSha256": SHA,
            "rawRows": len(rows), "uniqueActions": len(actions),
            "duplicateRowsRemoved": len(rows) - len(actions),
            "asOf": cutoff,
            "actionsAfterRelease": sum(x[2] > cutoff for x in actions),
            "columns": ["previous", "replacement_or_null_if_retired", "action_date"],
            "scope": "Official phenotype/MedGen concept history only, not RCV/VCV accession history or disease equivalence. Actions after the pinned XML release date are excluded from resolution. A historical table cannot establish current clinical validity or recover removed historical rows.",
        },
        "actions": actions,
    }
    out = ROOT / "src/data/clinvar-condition-history.json"
    out.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(json.dumps(data["source"], indent=2))


if __name__ == "__main__":
    main()
