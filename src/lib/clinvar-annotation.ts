import rawSubset from "../data/clinvar-release-subset.json";
import chromosomes from "../data/reference-chromosomes.json";
import { parseTable } from "./tabular";
import { projectionDigest } from "./record-ownership";

export const CLINVAR_METHOD = "symphony-clinvar-annotation-v1";
export type ClinvarConditionRecord = {
  accession: string;
  conditions: { db: string | null; id: string | null; name: string }[];
  reviewStatus: string | null;
  descriptions: {
    value: string;
    evaluatedOn: string | null;
    submissionCount: number | null;
  }[];
};
export type ClinvarRecord = {
  variationId: string;
  vcv: string;
  name: string;
  status: string;
  updatedOn: string;
  genes: string[];
  locations: {
    assembly: string;
    chromosome: string;
    position: number;
    ref: string;
    alt: string;
    accession: string;
    assemblyAccession: string | null;
  }[];
  rcvs: ClinvarConditionRecord[];
  sourceRecordSha256: string;
};
const subset: { source: typeof rawSubset.source; records: ClinvarRecord[] } =
  rawSubset;
export const CLINVAR_SUBSET = subset;
export type AnnotationInput = {
  assembly: string;
  chromosome: string;
  position: string;
  ref: string;
  alt: string;
  condition_id: string;
  accession: string;
};
export type AnnotationRow = {
  row: number;
  input: AnnotationInput;
  error: string | null;
};
export type SourceMatch = {
  record: ClinvarRecord;
  rcv: ClinvarConditionRecord;
};
export type AnnotationResult = AnnotationRow & {
  status:
    | "invalid"
    | "not-covered"
    | "reference-mismatch"
    | "alternate-not-covered"
    | "condition-required"
    | "condition-not-covered"
    | "condition-unresolved"
    | "accession-unresolved"
    | "version-mismatch"
    | "matched";
  reason: string;
  matches: SourceMatch[];
  candidates: SourceMatch[];
};
const required = [
  "assembly",
  "chromosome",
  "position",
  "ref",
  "alt",
  "condition_id",
];
const columns = [...required, "accession"];
function validate(input: AnnotationInput): string | null {
  if (input.assembly !== "GRCh37" && input.assembly !== "GRCh38")
    return "Choose GRCh37 or GRCh38; no build conversion is inferred.";
  if (!/^(?:[1-9]|1[0-9]|2[0-2]|X|Y|MT)$/.test(input.chromosome))
    return "Use a primary chromosome: 1–22, X, Y or MT.";
  const primary =
    chromosomes[input.assembly][
      input.chromosome as keyof typeof chromosomes.GRCh38
    ];
  if (!primary) return "Use a primary chromosome: 1–22, X, Y or MT.";
  if (
    !/^[1-9]\d*$/.test(input.position) ||
    !Number.isSafeInteger(+input.position) ||
    +input.position > primary.length
  )
    return "Position must be a 1-based integer within this assembly's chromosome length.";
  if (
    !/^[ACGT]$/.test(input.ref) ||
    !/^[ACGT]$/.test(input.alt) ||
    input.ref === input.alt
  )
    return "Use distinct single A/C/G/T alleles on the forward genomic strand. No strand flip, indel or multiallelic decomposition is inferred.";
  if (
    input.condition_id &&
    !/^MedGen:C(?:N)?\d{4,10}$/.test(input.condition_id)
  )
    return "Use an exact MedGen:C… or MedGen:CN… identifier; names/aliases are not inferred.";
  if (input.accession && !/^RCV\d{9}(?:\.[1-9]\d{0,5})?$/.test(input.accession))
    return "Use an RCV accession with optional version. VCV overall classifications are not condition-specific.";
  return null;
}
export function parseAnnotationCsv(text: string): AnnotationRow[] {
  if (text.length > 2_000_000)
    throw Error("Use a CSV under 2 million characters and at most 1,000 rows.");
  const [header, ...rows] = parseTable(text);
  if (
    !header ||
    required.some((h) => !header.includes(h)) ||
    header.some((h) => !columns.includes(h)) ||
    new Set(header).size !== header.length
  )
    throw Error(
      `Use these CSV headers: ${columns.join(",")}. accession is optional; condition_id may be blank for source inspection.`,
    );
  if (!rows.length || rows.length > 1000)
    throw Error("Provide 1–1,000 query rows. No row is silently truncated.");
  return rows.map((values, i) => {
    const input = Object.fromEntries(
      columns.map((k) => [k, values[header.indexOf(k)] ?? ""]),
    ) as AnnotationInput;
    return {
      row: i + 2,
      input,
      error:
        values.length !== header.length
          ? "Column count differs from the header; correct this row."
          : validate(input),
    };
  });
}
export function sourceReviewStars(status: string | null): number | null {
  const values: Record<string, number> = {
    "practice guideline": 4,
    "reviewed by expert panel": 3,
    "criteria provided, multiple submitters, no conflicts": 2,
    "criteria provided, single submitter": 1,
    "criteria provided, conflicting classifications": 1,
    "no assertion criteria provided": 0,
    "no classification provided": 0,
  };
  return status !== null && Object.prototype.hasOwnProperty.call(values, status)
    ? values[status]
    : null;
}
export function sourceNeedsReview(match: SourceMatch) {
  const stars = sourceReviewStars(match.rcv.reviewStatus);
  return (
    stars === null ||
    stars < 2 ||
    /conflict|uncertain|not provided|unflagged/i.test(
      `${match.rcv.reviewStatus} ${match.rcv.descriptions.map((d) => d.value).join(" ")}`,
    )
  );
}
export function conditionSpecific(rcv: ClinvarConditionRecord) {
  return (
    rcv.conditions.length === 1 &&
    rcv.conditions[0].db === "MedGen" &&
    /^C(?:N)?\d{4,10}$/.test(rcv.conditions[0].id || "") &&
    !/^(?:not provided|not specified)$/i.test(rcv.conditions[0].name) &&
    rcv.descriptions.length > 0 &&
    rcv.descriptions.every(
      (d) => d.value && !/^(?:not provided|no classifications?)/i.test(d.value),
    )
  );
}
const locus = (
  assembly: string,
  chromosome: string,
  position: string | number,
) => `${assembly}:${chromosome}:${position}`;
export function createClinvarAnnotator(
  records: ClinvarRecord[] = subset.records,
) {
  const index = new Map<
    string,
    { record: ClinvarRecord; ref: string; alt: string }[]
  >();
  for (const record of records) {
    if (record.status !== "current") continue;
    for (const loc of record.locations) {
      const key = locus(loc.assembly, loc.chromosome, loc.position);
      index.set(key, [
        ...(index.get(key) || []),
        { record, ref: loc.ref, alt: loc.alt },
      ]);
    }
  }
  return (row: AnnotationRow): AnnotationResult => {
    const q = row.input,
      error = row.error || validate(q);
    const result = (
      status: AnnotationResult["status"],
      reason: string,
      candidates: SourceMatch[] = [],
      matches: SourceMatch[] = [],
    ): AnnotationResult => ({
      ...row,
      error,
      status,
      reason,
      candidates,
      matches,
    });
    if (error) return result("invalid", error);
    const at = index.get(locus(q.assembly, q.chromosome, q.position)) || [];
    if (!at.length)
      return result(
        "not-covered",
        "This coordinate is not represented in the bounded source subset. No conclusion about ClinVar absence or benignity is possible.",
      );
    const sameRef = at.filter((r) => r.ref === q.ref);
    if (!sameRef.length)
      return result(
        "reference-mismatch",
        `Input REF differs from the source at this build/coordinate (source REF: ${[...new Set(at.map((r) => r.ref))].join(", ")}). Review the assembly and forward strand; no correction was applied.`,
      );
    const exact = sameRef.filter((r) => r.alt === q.alt);
    if (!exact.length)
      return result(
        "alternate-not-covered",
        "This REF/ALT pair is not represented at the coordinate in this subset. Other alternate alleles are not substituted.",
      );
    const all = exact.flatMap(({ record }) =>
      record.rcvs.map((rcv) => ({ record, rcv })),
    );
    let candidates = all;
    if (q.accession) {
      candidates = all.filter(
        (r) => r.rcv.accession.split(".")[0] === q.accession.split(".")[0],
      );
      if (!candidates.length)
        return result(
          "accession-unresolved",
          "The requested RCV is not represented for this allele. Merged/deleted accession resolution is unavailable in this subset; no replacement is assumed.",
          all,
        );
      if (
        q.accession.includes(".") &&
        candidates.every((r) => r.rcv.accession !== q.accession)
      )
        return result(
          "version-mismatch",
          "The requested RCV version differs from the pinned source. No silent version upgrade is applied.",
          candidates,
        );
    }
    if (!q.condition_id)
      return result(
        "condition-required",
        "Choose an exact condition identifier from the source candidates before assigning a condition-specific classification.",
        candidates,
      );
    const requested = candidates.filter((r) =>
      r.rcv.conditions.some((c) => `${c.db}:${c.id}` === q.condition_id),
    );
    if (!requested.length)
      return result(
        "condition-not-covered",
        "No RCV in this allele/accession scope explicitly contains that condition identifier. Condition names, aliases and related diseases are not treated as equivalent.",
        candidates,
      );
    if (requested.some((r) => !conditionSpecific(r.rcv)))
      return result(
        "condition-unresolved",
        "The source has a nonspecific/multi-condition context or no usable germline classification. It is retained for inspection without assigning a disease-specific result.",
        requested,
      );
    return result(
      "matched",
      "Exact build, primary chromosome coordinate, forward REF/ALT and explicit condition ID match. Classifications below are ClinVar source assertions, not a personal diagnosis or independent reclassification.",
      requested,
      requested,
    );
  };
}
const annotate = createClinvarAnnotator();
export function annotateClinvarRows(rows: AnnotationRow[]) {
  if (!rows.length || rows.length > 1000) throw Error("Analyze 1–1,000 rows.");
  return rows.map(annotate);
}
export function annotationCsv(results: AnnotationResult[]): unknown[][] {
  return [
    [
      "input_row",
      ...columns,
      "status",
      "reason",
      "source_vcv",
      "source_rcv",
      "source_condition",
      "source_germline_classification",
      "source_review_status",
      "source_review_stars",
      "source_evaluated_on",
      "release_file",
      "xml_release_date",
      "subset_id",
    ],
    ...results.flatMap((r) =>
      (r.matches.length ? r.matches : [null]).map((m) => [
        r.row,
        ...columns.map((k) => r.input[k as keyof AnnotationInput]),
        r.status,
        r.reason,
        m?.record.vcv ?? null,
        m?.rcv.accession ?? null,
        m?.rcv.conditions.map((c) => c.name).join("; ") ?? null,
        m?.rcv.descriptions.map((d) => d.value).join("; ") ?? null,
        m?.rcv.reviewStatus ?? null,
        m ? sourceReviewStars(m.rcv.reviewStatus) : null,
        m?.rcv.descriptions
          .map((d) => d.evaluatedOn ?? "unrecorded")
          .join("; ") ?? null,
        subset.source.releaseFile,
        subset.source.xmlReleaseDate,
        subset.source.id,
      ]),
    ),
  ];
}
export async function annotationReport(rows: AnnotationRow[], origin: string) {
  const input = JSON.parse(JSON.stringify(rows)) as AnnotationRow[];
  const results = JSON.parse(
    JSON.stringify(annotateClinvarRows(input)),
  ) as AnnotationResult[];
  const source = JSON.parse(JSON.stringify(subset)) as typeof subset;
  return {
    format: CLINVAR_METHOD,
    generatedAt: new Date().toISOString(),
    origin,
    input,
    inputSha256: await projectionDigest(input),
    source,
    sourceSha256: await projectionDigest(source),
    results,
    limits: [
      "Bounded subset, not full/latest ClinVar or genome-wide coverage. Unmatched does not mean benign or absent from ClinVar.",
      "Only exact forward genomic SNVs and explicit single MedGen condition contexts are assigned. No liftover, alias inference or merged-accession substitution.",
      "Source REF/ALT matching is not an independent FASTA verification. Review stars describe source review, not certainty or personal risk.",
      "Source assertions may be old, conflicting or unsupported. No patient carriage, zygosity, diagnosis, risk prediction or prescribing result is established.",
    ],
  };
}
export function queryForSource(
  record: ClinvarRecord,
  rcv = record.rcvs.find(conditionSpecific),
) {
  const loc =
    record.locations.find((l) => l.assembly === "GRCh38") ??
    record.locations[0];
  return {
    assembly: loc.assembly,
    chromosome: loc.chromosome,
    position: String(loc.position),
    ref: loc.ref,
    alt: loc.alt,
    condition_id:
      rcv?.conditions.length === 1
        ? `${rcv.conditions[0].db}:${rcv.conditions[0].id}`
        : "",
    accession: rcv?.accession ?? "",
  };
}
export function queriesToCsv(inputs: AnnotationInput[]) {
  const quote = (value: string) =>
    /[,\r\n"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return [
    columns.join(","),
    ...inputs.map((q) =>
      columns.map((k) => quote(q[k as keyof AnnotationInput])).join(","),
    ),
  ].join("\n");
}
