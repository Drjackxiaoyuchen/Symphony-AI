import { Download } from "lucide-react";
import { actionClass } from "./ui/ledger-tools";
import type {
  PatientNamespaceAudit,
  PatientIdentity,
} from "@/lib/patient-namespaces";
function Identity({ identity }: { identity: PatientIdentity | null }) {
  return identity ? (
    <dl className="space-y-2 text-caption mt-3">
      <div>
        <dt className="text-stone-500">Complete source URI</dt>
        <dd className="break-all font-mono text-micro mt-1">
          {identity.uri || "Not supplied"}
        </dd>
      </div>
      <div>
        <dt className="text-stone-500">Declared service base</dt>
        <dd className="break-all mt-1">
          {identity.namespace || "Not inferred"}
        </dd>
      </div>
      <div>
        <dt className="text-stone-500">Logical Patient ID</dt>
        <dd className="break-all mt-1">
          {identity.logicalId || "Not inferred"}
        </dd>
      </div>
      <div>
        <dt className="text-stone-500">Identifier form</dt>
        <dd>{identity.kind}</dd>
      </div>
    </dl>
  ) : (
    <p className="text-caption text-stone-500 mt-3">
      No structured Patient identity declared.
    </p>
  );
}
export function PatientNamespaceReview({
  audit,
  onExport,
  disabled = false,
}: {
  audit: PatientNamespaceAudit;
  onExport?: () => void;
  disabled?: boolean;
}) {
  return (
    <section
      aria-label="Patient namespace compatibility"
      className="rounded-xl border border-cream-300 bg-white p-4 mt-4"
    >
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-start">
        <div>
          <p className="text-micro uppercase tracking-wider text-copper-700">
            Source identity review
          </p>
          <h4 className="font-serif text-[20px] mt-1">{audit.decision}</h4>
        </div>
        <span
          className={`text-micro rounded-lg px-2 py-1 ${audit.compatible ? "bg-cream-100 text-stone-600" : "bg-amber-50 text-amber-800"}`}
        >
          {audit.compatible ? "Namespace gate passed" : "Source held"}
        </span>
      </div>
      <p className="text-caption text-stone-600 mt-3">{audit.explanation}</p>
      <div className="grid sm:grid-cols-2 gap-4 mt-4">
        <div className="min-w-0 rounded-xl bg-cream-50 p-3">
          <p className="font-medium text-caption">
            Saved structured sources ·{" "}
            {audit.input.existing.structuredSourceCount}
          </p>
          {audit.input.existing.identities.length ? (
            audit.input.existing.identities.map((r) => (
              <div
                key={r.identity.uri}
                className="border-t border-cream-300 mt-3 pt-2"
              >
                <p className="text-micro text-stone-500">
                  {r.sourceIds.length} source record
                  {r.sourceIds.length === 1 ? "" : "s"}
                </p>
                <Identity identity={r.identity} />
              </div>
            ))
          ) : (
            <p className="text-caption text-stone-500 mt-3">
              No saved structured Patient reference.
            </p>
          )}
          <p className="text-micro text-stone-500 mt-3">
            Metadata-only sources:{" "}
            {audit.input.existing.sourceCount -
              audit.input.existing.structuredSourceCount}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-cream-50 p-3">
          <p className="font-medium text-caption">Incoming source</p>
          <Identity identity={audit.input.candidate.identity} />
        </div>
      </div>
      <p className="text-micro text-stone-500 mt-4">
        Exact declared strings are compared. URI spelling differences remain
        unresolved. This is not patient verification; an alias needs separate
        source-specific evidence.
      </p>
      {onExport && (
        <button
          className={`${actionClass} mt-3`}
          disabled={disabled}
          onClick={onExport}
        >
          <Download size={14} /> Download identity audit
        </button>
      )}
    </section>
  );
}
