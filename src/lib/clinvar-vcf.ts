import chromosomes from "../data/reference-chromosomes.json";
import {
  parseAnnotationCsv,
  queriesToCsv,
  type AnnotationInputContext,
  type AnnotationRow,
} from "./clinvar-annotation";

const fields = ["#CHROM", "POS", "ID", "REF", "ALT", "QUAL", "FILTER", "INFO"];
export const PUBLIC_VCF_EXAMPLE = [
  "##fileformat=VCFv4.3",
  "##reference=GRCh38",
  '##FILTER=<ID=q10,Description="Quality below 10 (constructed QA example)">',
  fields.join("\t"),
  "chr2\t47791125\tpublic-01\tt\ta\t60\tPASS\t.",
  "chr2\t47803454\tpublic-02\tG\tT\t60\tPASS\t.",
  "chr7\t6003794\tpublic-03\tT\tC\t60\tPASS\t.",
  "chr2\t47791125\tpublic-held\tT\tA\t5\tq10\t.",
  "chr2\t47791125\tpublic-unassessed\tT\tA\t.\t.\t.",
  "chr2\t47791125\tpublic-multiallelic\tT\tA,G\t60\tPASS\t.",
  "chr2\t47791125\tpublic-wrong-ref\tG\tA\t60\tPASS\t.",
  "chr2\t1\tpublic-uncovered\tA\tG\t60\tPASS\t.",
  "chr2\t0\tpublic-invalid-position\tT\tA\t60\tPASS\t.",
].join("\n");

function chromosomeName(value: string, assembly: "GRCh37" | "GRCh38") {
  if (/^(?:[1-9]|1\d|2[0-2]|X|Y|MT)$/.test(value)) return value;
  if (value === "M" || value === "chrM" || value === "chrMT") return "MT";
  const chr = value.match(/^chr([1-9]|1\d|2[0-2]|X|Y)$/);
  if (chr) return chr[1];
  return (
    Object.entries(chromosomes[assembly]).find(
      ([, c]) => c.accession === value,
    )?.[0] ?? value
  );
}

/** Bounded VCF site projection. This is not a full VCF/genotype validator. */
export function parseVcfSites(
  text: string,
  assembly: string,
): { rows: AnnotationRow[]; context: AnnotationInputContext } {
  if (assembly !== "GRCh37" && assembly !== "GRCh38")
    throw Error("Declare GRCh37 or GRCh38 before analyzing VCF sites.");
  if (text.length > 2_000_000)
    throw Error(
      "Use a plain-text VCF under 2 million characters and at most 1,000 records; compressed VCF/BCF is not supported.",
    );
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const version = lines[0]?.match(/^##fileformat=(VCFv4\.[2-5])$/)?.[1];
  if (!version)
    throw Error(
      "Begin with ##fileformat=VCFv4.2, 4.3, 4.4 or 4.5. Use plain-text, tab-separated VCF.",
    );
  const headerAt = lines.findIndex((line) => line.startsWith("#CHROM\t"));
  if (headerAt < 1)
    throw Error(
      "Provide the tab-separated #CHROM POS ID REF ALT QUAL FILTER INFO header.",
    );
  const header = lines[headerAt].split("\t");
  if (
    fields.some((field, i) => header[i] !== field) ||
    (header.length !== 8 && (header.length < 10 || header[8] !== "FORMAT"))
  )
    throw Error(
      "Use the eight standard site columns, optionally followed by FORMAT and sample columns.",
    );
  if (new Set(header.slice(9)).size !== header.slice(9).length)
    throw Error(
      "VCF sample header names must be unique; sample columns are not analyzed.",
    );
  if (
    lines
      .slice(1, headerAt)
      .some(
        (line) => !line.startsWith("##") || line.startsWith("##fileformat="),
      )
  )
    throw Error(
      "Only metadata lines may precede #CHROM, with one fileformat declaration on the first line.",
    );
  const references = lines
    .slice(1, headerAt)
    .filter((l) => l.startsWith("##reference=") || l.startsWith("##contig="));
  const hints = new Set<string>();
  for (const reference of references) {
    const tests = reference.startsWith("##reference=")
      ? [reference.slice(12)]
      : [...reference.matchAll(/(?:,|<)assembly=([^,>]+)/g)].map((m) => m[1]);
    for (const declaration of tests) {
      if (
        /(?:^|[^A-Za-z0-9])(?:hg18|NCBI36|B36|GRCh3[0-6])(?:[^A-Za-z0-9]|$)/i.test(
          declaration,
        )
      )
        throw Error(
          "The VCF header declares a recognized unsupported assembly. No build conversion is inferred.",
        );
      for (const m of declaration.matchAll(
        /(?:^|[^A-Za-z0-9])(GRCh37|GRCh38|hg19|hg38)(?=[^A-Za-z0-9]|$)/gi,
      ))
        hints.add(/^(?:GRCh37|hg19)$/i.test(m[1]) ? "GRCh37" : "GRCh38");
    }
  }
  if ([...hints].some((h) => h !== assembly))
    throw Error(
      `Selected assembly ${assembly} conflicts with recognized VCF header declarations (${[...hints].join(", ")}). Review the source; no liftover is applied.`,
    );
  const records: { line: number; cells: string[] }[] = [];
  let ignoredBlankLines = 0;
  for (let i = headerAt + 1; i < lines.length; i++) {
    if (!lines[i].trim()) {
      if (i < lines.length - 1) ignoredBlankLines++;
      continue;
    }
    if (lines[i].startsWith("#"))
      throw Error(
        "Metadata or repeated headers after #CHROM are not supported.",
      );
    records.push({ line: i + 1, cells: lines[i].split("\t") });
  }
  if (!records.length || records.length > 1000)
    throw Error(
      "Provide 1–1,000 VCF records. No record is silently truncated.",
    );
  const rows = records.map(({ line, cells }) => {
    const site = fields.map((_, i) => cells[i] ?? "");
    const chrom = chromosomeName(site[0], assembly),
      ref = site[3].toUpperCase(),
      alt = site[4].toUpperCase();
    const normalizations = [
      [site[0], chrom],
      [site[3], ref],
      [site[4], alt],
    ]
      .filter(([from, to]) => from !== to)
      .map(([from, to]) => `${from} → ${to}`);
    const row = parseAnnotationCsv(
      queriesToCsv([
        {
          assembly,
          chromosome: chrom,
          position: site[1],
          ref,
          alt,
          condition_id: "",
          accession: "",
        },
      ]),
    )[0];
    row.row = line;
    row.vcf = { line, columns: site, normalizations };
    const fail = (reason: string, held = false) => {
      row.error = reason;
      if (held) row.inputGate = "held";
      return row;
    };
    if (cells.length !== header.length || site.some((v) => !v || /\s/.test(v)))
      return fail(
        "VCF column count or site-field syntax is invalid. Use tabs and '.' for missing fields; no record was omitted.",
      );
    if (
      site[5] !== "." &&
      (!/^[+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(site[5]) ||
        !Number.isFinite(+site[5]))
    )
      return fail(
        "VCF QUAL must be a finite nonnegative number or '.'. It is retained, not converted to clinical confidence.",
      );
    const filters = site[6].split(";");
    if (
      site[6] === "0" ||
      new Set(filters).size !== filters.length ||
      filters.some((f) => !f) ||
      (filters.length > 1 &&
        filters.some((f) => f === "." || f === "PASS" || f === "0"))
    )
      return fail(
        "VCF FILTER syntax is invalid: PASS or '.' must stand alone; 0 and duplicate/empty filters are not allowed.",
      );
    const primary = Object.prototype.hasOwnProperty.call(
      chromosomes[assembly],
      chrom,
    )
      ? chromosomes[assembly][chrom as keyof typeof chromosomes.GRCh38]
      : undefined;
    if (
      !primary ||
      !/^[1-9]\d*$/.test(site[1]) ||
      !Number.isSafeInteger(+site[1]) ||
      +site[1] > primary.length
    )
      return row;
    if (!/^[ACGT]$/.test(ref) || !/^[ACGT]$/.test(alt)) {
      const validUnsupported =
        /^[ACGTN]+$/.test(ref) &&
        alt
          .split(",")
          .every(
            (a) =>
              /^[ACGTN]+$/.test(a) ||
              a === "." ||
              a === "*" ||
              /^<[A-Z0-9_:]+>$/.test(a) ||
              /^[ACGTN.]*[\[\]][A-Z0-9_:]+[\[\]][ACGTN.]*$/.test(a),
          );
      return fail(
        validUnsupported
          ? "This VCF record has an unsupported indel, ambiguous, multiallelic, symbolic or no-ALT form. No decomposition, strand correction or annotation was applied."
          : "VCF REF/ALT syntax is not supported; review this source record.",
        validUnsupported,
      );
    }
    if (row.error) return row;
    if (site[6] !== "PASS")
      return fail(
        site[6] === "."
          ? "VCF filters were not assessed (FILTER '.'). This record is withheld; changing the label is not a quality assessment."
          : `VCF FILTER ${site[6]} did not pass. This record is withheld from source assignment.`,
        true,
      );
    return row;
  });
  return {
    rows,
    context: {
      format: "symphony-vcf-sites-v1",
      vcfVersion: version,
      declaredAssembly: assembly,
      referenceHints: [...hints].sort(),
      ignoredSampleColumns: Math.max(0, header.length - 9),
      ignoredBlankLines,
      siteProjection: [
        lines[0],
        fields.join("\t"),
        ...records.map(({ cells }) =>
          fields.map((_, i) => cells[i] ?? "").join("\t"),
        ),
      ].join("\n"),
    },
  };
}
