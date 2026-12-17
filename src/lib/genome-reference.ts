import chromosomes from "../data/reference-chromosomes.json";
import {
  genomeEvidenceSchema,
  variantKey,
  type GenomeEvidence,
} from "./genome-evidence";
import { projectionDigest } from "./record-ownership";
export const GENOME_REFERENCE_METHOD = "symphony-genome-reference-v1";
export type Assembly = keyof typeof chromosomes;
export function parseReferenceWindow(input: string, assembly: Assembly) {
  if (!(assembly === "GRCh37" || assembly === "GRCh38"))
    throw Error("Choose GRCh37 or GRCh38.");
  if (input.length > 1_100_000)
    throw Error(
      "Use one FASTA window of at most 1,000,000 bases (1.1 million input characters).",
    );
  const lines = input.trim().split(/\r?\n/),
    header = lines.shift() || "";
  const m = /^>(NC_\d{6}\.\d+):([1-9]\d*)-([1-9]\d*)(?:\s[^\r\n]*)?$/.exec(
    header,
  );
  if (!m)
    throw Error(
      "Use a forward FASTA window header, e.g. >NC_000006.12:107634815-107634835. Include accession version and 1-based inclusive range.",
    );
  const [, accession, s, e] = m,
    start = Number(s),
    end = Number(e);
  const molecule = Object.entries(chromosomes[assembly]).find(
    ([, v]) => v.accession === accession,
  );
  if (!molecule)
    throw Error(
      "This accession/version is not a supported primary chromosome in the chosen assembly. No build conversion is performed.",
    );
  const [chromosome, reference] = molecule;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start > end ||
    end > reference.length ||
    end - start + 1 > 1_000_000
  )
    throw Error(
      "Use an ordered range within the chromosome length and the 1,000,000-base window limit.",
    );
  // No internal whitespace, comments, second headers, gaps or reverse complement inference.
  if (
    !lines.length ||
    lines.some((l) => l !== "" && !/^[ACGTRYSWKMBDHVN]+$/i.test(l))
  )
    throw Error(
      "Use one FASTA sequence with DNA IUPAC letters only; no gaps, spaces or extra records.",
    );
  const sequence = lines.join("").toUpperCase();
  if (sequence.length !== end - start + 1)
    throw Error(
      "Sequence length must equal the 1-based inclusive header range.",
    );
  return {
    assembly,
    assemblyAccession:
      assembly === "GRCh38" ? "GCF_000001405.40" : "GCF_000001405.25",
    accession,
    chromosome,
    chromosomeLength: reference.length,
    start,
    end,
    sequence,
  };
}
export function compareReferenceWindow(
  entries: GenomeEvidence[],
  reference: ReturnType<typeof parseReferenceWindow>,
) {
  const parsed = genomeEvidenceSchema.array().max(5000).parse(entries);
  return referenceRows(parsed, reference);
}
function referenceRows(
  parsed: GenomeEvidence[],
  reference: ReturnType<typeof parseReferenceWindow>,
) {
  return parsed.map((r) => {
    const v = r.variant;
    let status: "match" | "mismatch" | "unassessed" = "unassessed",
      reason: string,
      observedBase: string | null = null;
    if (v.assembly !== reference.assembly) reason = "Different assembly";
    else if (v.chromosome !== reference.chromosome)
      reason = "Different chromosome";
    else if (v.position < reference.start || v.position > reference.end)
      reason = "Outside supplied window";
    else {
      observedBase = reference.sequence[v.position - reference.start];
      if (!/^[ACGT]$/.test(observedBase)) reason = "Ambiguous reference base";
      else {
        status = observedBase === v.ref ? "match" : "mismatch";
        reason =
          status === "match"
            ? "REF matches supplied sequence"
            : "REF differs from supplied sequence";
      }
    }
    return {
      id: r.id,
      name: r.name,
      accession: r.accession,
      variant: variantKey(v),
      ref: v.ref,
      alt: v.alt,
      observedBase,
      status,
      reason,
    };
  });
}
export async function createReferenceCheck(
  input: string,
  assembly: Assembly,
  entries: GenomeEvidence[],
  checkedAt = new Date().toISOString(),
) {
  // Zod clones the complete input before the first asynchronous boundary.
  const inputSnapshots = genomeEvidenceSchema.array().max(5000).parse(entries);
  const reference = parseReferenceWindow(input, assembly),
    rows = referenceRows(inputSnapshots, reference);
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  return {
    method: GENOME_REFERENCE_METHOD,
    checkedAt,
    reference: {
      ...reference,
      inputSha256: Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join(""),
      source:
        "User-supplied FASTA; header and sequence authenticity not verified",
    },
    inputSnapshots,
    entriesSha256: await projectionDigest(inputSnapshots),
    rows,
    counts: {
      total: rows.length,
      match: rows.filter((r) => r.status === "match").length,
      mismatch: rows.filter((r) => r.status === "mismatch").length,
      unassessed: rows.filter((r) => r.status === "unassessed").length,
    },
    limitations:
      "REF equality only. ALT, genotype, RCV identity/version, merged accessions, condition aliases and classifications are not validated. No strand/build conversion. Snapshot counts may repeat the same variant. View-local; not included in personal reports.",
  };
}
export function referenceCheckCsvRows(
  check: Awaited<ReturnType<typeof createReferenceCheck>>,
): unknown[][] {
  return [
    [
      "snapshot_id",
      "label",
      "rcv_transcribed",
      "variant_transcribed",
      "ref_transcribed",
      "alt_transcribed",
      "supplied_base",
      "status",
      "reason",
      "reference_accession_version",
      "reference_assembly",
      "window_start_1_based",
      "window_end_inclusive",
      "fasta_input_sha256",
      "entries_projection_sha256",
      "checked_at",
      "method",
      "source_basis",
    ],
    ...check.rows.map((r) => [
      r.id,
      r.name,
      r.accession,
      r.variant,
      r.ref,
      r.alt,
      r.observedBase,
      r.status,
      r.reason,
      check.reference.accession,
      check.reference.assembly,
      check.reference.start,
      check.reference.end,
      check.reference.inputSha256,
      check.entriesSha256,
      check.checkedAt,
      check.method,
      check.reference.source,
    ]),
  ];
}
