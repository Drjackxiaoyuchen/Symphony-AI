"use client";
import { useEffect, useRef, useState } from "react";
import { Dna, Play, Upload } from "lucide-react";
import { Card } from "./ui/card";
import {
  actionClass,
  primaryClass,
  fieldClass,
  messageOf,
} from "./ui/ledger-tools";
import { PUBLIC_VCF_EXAMPLE } from "@/lib/clinvar-vcf";

export default function ClinvarVcfInput({
  value,
  origin,
  error,
  onChange,
  onAnalyze,
  onInvalidate,
  onError,
}: {
  value: string;
  origin: string;
  error: string;
  onChange: (value: string, origin?: string) => void;
  onAnalyze: (value: string, assembly: string, origin: string) => void;
  onInvalidate: () => void;
  onError: (message: string) => void;
}) {
  const [assembly, setAssembly] = useState("");
  const file = useRef<HTMLInputElement>(null),
    read = useRef(0);
  useEffect(
    () => () => {
      read.current++;
    },
    [],
  );
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-title">
            Bring a VCF site list into the workbench
          </h3>
          <p className="text-caption text-stone-500 mt-2">
            Plain-text VCF 4.2–4.5 · up to 1,000 records · declare the assembly,
            then choose exact source conditions.
          </p>
        </div>
        <button
          className={actionClass}
          onClick={() => {
            read.current++;
            setAssembly("GRCh38");
            const origin =
              "public constructed VCF sites · invented QUAL/FILTER values and deliberate held/invalid records; not patient findings";
            onChange(PUBLIC_VCF_EXAMPLE, origin);
            onAnalyze(PUBLIC_VCF_EXAMPLE, "GRCh38", origin);
          }}
        >
          <Play size={13} /> Try public VCF sites
        </button>
      </div>
      <label className="block text-caption text-stone-600 mt-4">
        Declared VCF assembly
        <select
          aria-label="Declared VCF assembly"
          className={fieldClass}
          value={assembly}
          onChange={(e) => {
            read.current++;
            setAssembly(e.target.value);
            onInvalidate();
          }}
        >
          <option value="">Choose the source assembly</option>
          <option value="GRCh38">GRCh38</option>
          <option value="GRCh37">GRCh37</option>
        </select>
      </label>
      <label className="block text-caption text-stone-600 mt-4">
        VCF site text
        <textarea
          aria-label="VCF site text"
          spellCheck={false}
          className={`${fieldClass} font-mono text-[12px] min-h-[190px]`}
          value={value}
          placeholder={
            "##fileformat=VCFv4.3\n##reference=GRCh38\n#CHROM\tPOS\tID\tREF\tALT\tQUAL\tFILTER\tINFO"
          }
          onChange={(e) => {
            read.current++;
            onChange(e.target.value, "local VCF site input");
          }}
        />
      </label>
      <p className="text-micro text-stone-500 mt-3">
        Only the eight site fields are analyzed. FORMAT/sample columns are
        excluded from the report projection; genotype, carriage and germline
        origin are not assessed. INFO annotations are retained as source text
        and never supply a clinical classification. PASS is a supplied filter
        label, not a verified quality score.
      </p>
      <div className="flex flex-wrap gap-2 mt-4">
        <button
          className={primaryClass}
          disabled={!value.trim() || !assembly}
          onClick={() => onAnalyze(value, assembly, origin)}
        >
          <Dna size={14} /> Analyze VCF sites
        </button>
        <button className={actionClass} onClick={() => file.current?.click()}>
          <Upload size={13} /> Open plain-text VCF
        </button>
        <button
          className={actionClass}
          disabled={!value}
          onClick={() => {
            read.current++;
            onChange("", "local VCF site input");
            onInvalidate();
          }}
        >
          Clear VCF
        </button>
      </div>
      <input
        ref={file}
        type="file"
        accept=".vcf,text/plain"
        hidden
        aria-label="Open VCF site file"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          const token = ++read.current;
          try {
            if (f.size > 2_000_000)
              throw Error(
                "Use a plain-text VCF under 2 MB. Compressed VCF/BCF is not supported.",
              );
            const text = await f.text();
            if (token === read.current) onChange(text, "local VCF site file");
          } catch (err) {
            if (token === read.current) onError(messageOf(err));
          }
        }}
      />
      {error && (
        <p role="alert" className="text-caption text-rose-dark mt-3">
          {error}
        </p>
      )}
      <details className="text-micro text-stone-500 mt-4">
        <summary className="cursor-pointer text-copper-700">
          Supported projection & withheld records
        </summary>
        <p className="mt-3">
          Single forward genomic A/C/G/T substitutions with FILTER PASS can
          enter source lookup. Other filter labels, unassessed filters, indels,
          ambiguous/multiallelic/symbolic forms remain withheld. Malformed
          records stay visible as input errors. Exact chr-prefix / mitochondrial
          / versioned primary RefSeq names and base-letter case are normalized
          and recorded; no liftover, strand flip or variant decomposition
          occurs.
        </p>
        <p className="mt-2">
          Recognized reference/contig build declarations are checked for
          disagreement; unknown reference text cannot authenticate an assembly.
          Changing assembly or rerunning resets condition choices. Reports
          contain the eight-field projection and selected query conditions, not
          a lossless copy of the original VCF.
        </p>
      </details>
    </Card>
  );
}
