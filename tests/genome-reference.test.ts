import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  parseReferenceWindow,
  compareReferenceWindow,
  createReferenceCheck,
  referenceCheckCsvRows,
} from "../src/lib/genome-reference";
import type { GenomeEvidence } from "../src/lib/genome-evidence";
import { toCsv } from "../src/lib/tabular";
const dir = "docs/references/refseq-2026-12-17/";
const fasta = readFileSync(dir + "grch38-chr6-window.fasta", "utf8");
const r = (
  patch: Partial<GenomeEvidence> = {},
  v: Partial<GenomeEvidence["variant"]> = {},
): GenomeEvidence => ({
  id: "qa-1",
  name: "Invented transcription",
  variant: {
    assembly: "GRCh38",
    chromosome: "6",
    position: 107634825,
    ref: "C",
    alt: "T",
    ...v,
  },
  rsid: "",
  conditionId: "MedGen:C0000001",
  condition: "Invented QA context",
  accession: "RCV999999999.1",
  classification: "Uncertain significance",
  reviewStatus: "not recorded",
  evaluatedOn: null,
  capturedAt: "2026-12-17T00:00:00Z",
  citationPmids: [],
  notes: "Synthetic QA, no personal or source classification claim",
  origin: "manual source transcription",
  assertionType: "germline",
  ...patch,
});
test("84 independent Python outcomes reproduce pinned public sequence bases and negative substitutions", async () => {
  const ref = JSON.parse(
    readFileSync(
      "docs/validation/genome-reference-python-2026-12-17.json",
      "utf8",
    ),
  );
  assert.equal(ref.mappingsChecked, 50);
  assert.equal(ref.cases.length, 84);
  for (const c of ref.cases) {
    const input = readFileSync(dir + c.fastaFile, "utf8"),
      result = await createReferenceCheck(input, c.assembly, [
        r(
          {},
          {
            assembly: c.assembly,
            position: c.position,
            ref: c.ref,
            alt: c.ref === "T" ? "A" : "T",
          },
        ),
      ]);
    assert.equal(result.rows[0].observedBase, c.expectedBase);
    assert.equal(result.rows[0].status, c.expectedStatus);
    assert.equal(result.reference.inputSha256, c.inputSha256);
  }
});
test("assembly, chromosome, range and ambiguous bases are unassessed with explicit denominators", () => {
  const window = parseReferenceWindow(
    fasta.replace("CGTGGGCCACCGAGCCCGGCT", "NGTGGGCCACCGAGCCCGGCT"),
    "GRCh38",
  );
  const rows = [
    r(),
    r({ id: "2" }, { ref: "A" }),
    r({ id: "3" }, { assembly: "GRCh37" }),
    r({ id: "4" }, { chromosome: "1" }),
    r({ id: "5" }, { position: 107634814 }),
    r({ id: "6" }, { position: 107634815 }),
  ];
  assert.deepEqual(
    compareReferenceWindow(rows, window).map((v) => [v.status, v.reason]),
    [
      ["match", "REF matches supplied sequence"],
      ["mismatch", "REF differs from supplied sequence"],
      ["unassessed", "Different assembly"],
      ["unassessed", "Different chromosome"],
      ["unassessed", "Outside supplied window"],
      ["unassessed", "Ambiguous reference base"],
    ],
  );
});
test("version, assembly, primary chromosome, coordinate and FASTA structure gates reject unsafe inference", () => {
  for (const input of [
    ">NC_000006:1-1\nA",
    ">NC_000006.99:1-1\nA",
    ">NC_000006.12:c1-2\nAC",
    ">NC_000006.12:2-1\nAC",
    ">NC_000006.12:0-1\nAC",
    ">NC_000006.12:1-2\nA",
    ">NC_000006.12:1-1\nAC",
    ">NC_000006.12:1-1\nA-",
    ">NC_000006.12:1-2\nA C",
    ">NC_000006.12:1-1\nA\n>NC_000006.12:2-2\nC",
    ">NC_000006.12:1-1\n1",
    ">NC_000006.12:1-1\nU",
    ">NC_000006.12:1-1\n;A",
    ">NC_000006.12:1-1000001\nA",
  ])
    assert.throws(() => parseReferenceWindow(input, "GRCh38"));
  assert.throws(() => parseReferenceWindow(fasta, "GRCh37"));
  assert.throws(() => parseReferenceWindow("A".repeat(1100001), "GRCh38"));
  assert.throws(() =>
    parseReferenceWindow(">NC_000006.12:170805980-170805980\nA", "GRCh38"),
  );
});
test("inclusive boundary bases, wrapping, lower case and all ambiguity codes retain exact scope", () => {
  const seq = "acgtryswkmbdhvn",
    window = parseReferenceWindow(
      ">NC_000006.12:1-15 example\r\n" +
        seq.slice(0, 5) +
        "\r\n" +
        seq.slice(5) +
        "\r\n",
      "GRCh38",
    );
  assert.equal(window.sequence, seq.toUpperCase());
  assert.equal(window.end, 15);
  const rows = compareReferenceWindow(
    [
      r({}, { position: 1, ref: "A" }),
      r({ id: "2" }, { position: 15 }),
      r({ id: "3" }, { position: 16 }),
    ],
    window,
  );
  assert.deepEqual(
    rows.map((r) => r.status),
    ["match", "unassessed", "unassessed"],
  );
});
test("every result is retained, duplicate variants are snapshot counts, and inputs/classifications stay fixed", async () => {
  const entries = [
      r(),
      r({
        id: "2",
        accession: "RCV999999999.2",
        classification: "Invented class change",
      }),
    ],
    before = JSON.stringify(entries),
    c = await createReferenceCheck(
      fasta,
      "GRCh38",
      entries,
      "2026-12-17T00:00:00Z",
    );
  assert.equal(JSON.stringify(entries), before);
  assert.deepEqual(c.counts, {
    total: 2,
    match: 2,
    mismatch: 0,
    unassessed: 0,
  });
  assert.equal(c.rows.length, 2);
  const empty = await createReferenceCheck(fasta, "GRCh38", []);
  assert.equal(empty.counts.total, 0);
});
test("receipts bind raw input and complete evidence independently; changed bytes and source fields invalidate identity", async () => {
  const a = await createReferenceCheck(fasta, "GRCh38", [r()]),
    b = await createReferenceCheck(fasta.replace(/\n/g, "\r\n"), "GRCh38", [
      r(),
    ]),
    c = await createReferenceCheck(fasta, "GRCh38", [
      r({ notes: "Changed transcription" }),
    ]);
  assert.equal(
    a.reference.inputSha256,
    createHash("sha256").update(fasta).digest("hex"),
  );
  assert.notEqual(a.reference.inputSha256, b.reference.inputSha256);
  assert.equal(a.reference.sequence, b.reference.sequence);
  assert.notEqual(a.entriesSha256, c.entriesSha256);
  const canonical = (v: any): string =>
    Array.isArray(v)
      ? "[" + v.map(canonical).join(",") + "]"
      : v && typeof v === "object"
        ? "{" +
          Object.keys(v)
            .sort()
            .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
            .join(",") +
          "}"
        : JSON.stringify(v);
  assert.equal(
    a.entriesSha256,
    createHash("sha256")
      .update(canonical([r()]))
      .digest("hex"),
  );
});
test("CSV and JSON include all rows, missingness, basis and method without spreadsheet formula execution", async () => {
  const c = await createReferenceCheck(fasta, "GRCh38", [
    r({ name: "=1+1" }),
    r({ id: "2" }, { assembly: "GRCh37" }),
  ]);
  const rows = referenceCheckCsvRows(c),
    csv = toCsv(rows);
  assert.equal(rows.length, 3);
  assert.equal(rows[2][6], null);
  assert.ok(csv.includes("'=1+1"));
  assert.ok(csv.includes("Different assembly"));
  assert.ok(csv.includes(c.entriesSha256));
  assert.ok(csv.includes("symphony-genome-reference-v1"));
  assert.equal(
    JSON.parse(JSON.stringify(c)).reference.sequence,
    "CGTGGGCCACCGAGCCCGGCT",
  );
});
test("ledger domain and window size gates are applied before comparisons", () => {
  assert.throws(() =>
    compareReferenceWindow(
      [r({}, { ref: "N" })],
      parseReferenceWindow(fasta, "GRCh38"),
    ),
  );
  assert.throws(() =>
    compareReferenceWindow(
      Array.from({ length: 5001 }, () => r()),
      parseReferenceWindow(fasta, "GRCh38"),
    ),
  );
  assert.equal(
    parseReferenceWindow(
      ">NC_000006.12:1-1000000\n" + "A".repeat(1000000),
      "GRCh38",
    ).sequence.length,
    1000000,
  );
});
test("all 50 primary accessions and length boundaries match independently read NCBI assembly reports", () => {
  const manifest = JSON.parse(readFileSync(dir + "manifest.json", "utf8"));
  for (const source of manifest.sources)
    assert.equal(
      createHash("sha256")
        .update(readFileSync(dir + source.file))
        .digest("hex"),
      source.sha256,
    );
  let n = 0;
  for (const [assembly, slug] of [
    ["GRCh38", "grch38"],
    ["GRCh37", "grch37"],
  ] as const) {
    for (const line of readFileSync(
      dir + slug + "-assembly-report.txt",
      "utf8",
    ).split(/\r?\n/)) {
      if (!line || line.startsWith("#")) continue;
      const c = line.split("\t");
      if (
        c[1] !== "assembled-molecule" ||
        !/^([1-9]|1\d|2[0-2]|X|Y|MT)$/.test(c[2])
      )
        continue;
      const end = Number(c[8]),
        v = parseReferenceWindow(`>${c[6]}:${end}-${end}\nA`, assembly);
      assert.equal(v.chromosome, c[2]);
      assert.equal(v.chromosomeLength, end);
      assert.throws(() =>
        parseReferenceWindow(`>${c[6]}:${end + 1}-${end + 1}\nA`, assembly),
      );
      n++;
    }
  }
  assert.equal(n, 50);
});
test("an immutable full input snapshot precedes hashing and can reproduce the receipt after caller edits", async () => {
  const entries = [r()],
    pending = createReferenceCheck(fasta, "GRCh38", entries);
  entries[0].variant.ref = "A";
  entries[0].notes = "Edited while hashing";
  const result = await pending;
  assert.equal(result.inputSnapshots[0].variant.ref, "C");
  assert.equal(result.rows[0].status, "match");
  const replay = await createReferenceCheck(
    fasta,
    "GRCh38",
    JSON.parse(JSON.stringify(result.inputSnapshots)),
    result.checkedAt,
  );
  assert.deepEqual(replay, result);
});
