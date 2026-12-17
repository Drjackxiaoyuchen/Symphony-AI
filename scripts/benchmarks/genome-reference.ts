import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import {
  createReferenceCheck,
  referenceCheckCsvRows,
} from "../../src/lib/genome-reference";
import { toCsv } from "../../src/lib/tabular";
async function run() {
  const fasta = readFileSync(
      "docs/references/refseq-2026-12-17/grch38-chr6-window.fasta",
      "utf8",
    ),
    seed = JSON.parse(
      readFileSync("docs/examples/genome-reference-synthetic.json", "utf8"),
    ).entries;
  const small = await createReferenceCheck(
    fasta,
    "GRCh38",
    seed,
    "2026-12-17T01:00:00Z",
  );
  writeFileSync(
    "docs/validation/genome-reference-example-2026-12-17.json",
    JSON.stringify(small, null, 2) + "\n",
  );
  writeFileSync(
    "docs/validation/genome-reference-example-2026-12-17.csv",
    toCsv(referenceCheckCsvRows(small)),
  );
  const rows = Array.from({ length: 5000 }, (_, i) => ({
      ...seed[i % 4],
      id: "bench-" + i,
      accession: "RCV999999999." + (i + 1),
    })),
    before = JSON.stringify(rows),
    t = performance.now(),
    check = await createReferenceCheck(fasta, "GRCh38", rows),
    ms = performance.now() - t;
  writeFileSync(
    "docs/validation/genome-reference-performance-2026-12-17.json",
    JSON.stringify(
      {
        date: "2026-12-17",
        syntheticOnly: true,
        runtime: process.version,
        snapshots: 5000,
        windowBases: 21,
        elapsedMs: ms,
        counts: check.counts,
        inputUnchanged: JSON.stringify(rows) === before,
        limits: "One local Node run; not browser latency or clinical validity.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log({ elapsedMs: ms, counts: check.counts });
}
run();
