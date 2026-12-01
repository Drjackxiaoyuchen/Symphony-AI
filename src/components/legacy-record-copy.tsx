"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Copy } from "lucide-react";
import { Card } from "./ui/card";
import { SectionTitle } from "./ui/section-title";
import {
  Field,
  actionClass,
  primaryClass,
  fieldClass,
  messageOf,
} from "./ui/ledger-tools";
import { ObservationTable } from "./medical-observations";
import { ReferenceAudit } from "./reference-audit";
import { PatientNamespaceReview } from "./patient-namespace-review";
import {
  PatientNamespaceHold,
  type PatientNamespaceAudit,
} from "@/lib/patient-namespaces";
import { useLedger } from "@/lib/use-ledger";
import { KEYS } from "@/lib/user-data";
import { medicalRecordSchema, validateRecordSet } from "@/lib/medical-records";
import {
  recordAssignmentSchema,
  validateAssignmentSet,
} from "@/lib/record-ownership";
import {
  prepareLegacyCopy,
  commitLegacyCopy,
  type LegacyCopyDraft,
} from "@/lib/legacy-record-copy";
import type { FamilyProfile } from "@/lib/family-history";
import type { NotebookSnapshot, RecordCopyReceipt } from "@/lib/person-medical";

export function CopyReceipt({ receipt }: { receipt: RecordCopyReceipt }) {
  return (
    <details className="rounded-xl border border-cream-300 bg-cream-50 p-4 mt-4 text-caption">
      <summary className="cursor-pointer font-medium text-copper-700">
        Source-register copy receipt · {receipt.copiedAt}
      </summary>
      <p className="text-stone-500 mt-3">
        Historical review at copy time. Later source edits or attribution
        changes do not update this frozen copy. This receipt is not a signature
        or verified patient match.
      </p>
      <dl className="space-y-3 mt-3 break-words">
        <div>
          <dt className="text-stone-500">Original source</dt>
          <dd>
            {receipt.attribution.name} · {receipt.targetRecordId}
          </dd>
        </div>
        <div>
          <dt className="text-stone-500">Copy review basis</dt>
          <dd>{receipt.basis}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Original attribution</dt>
          <dd>
            {receipt.attribution.personName} · {receipt.attribution.reviewedAt}
          </dd>
          <dd>{receipt.attribution.basis}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Original source register saved</dt>
          <dd>{receipt.sourceLedgerUpdatedAt}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Source projection SHA-256</dt>
          <dd className="font-mono text-micro break-all">
            {receipt.sourceDigest}
          </dd>
        </div>
        <div>
          <dt className="text-stone-500">
            Reviewed identity SHA-256 at copy time
          </dt>
          <dd className="font-mono text-micro break-all">
            {receipt.attribution.personDigest}
          </dd>
        </div>
      </dl>
    </details>
  );
}

export default function LegacyRecordCopy({
  person,
  snapshot,
  disabled,
}: {
  person: FamilyProfile;
  snapshot: NotebookSnapshot;
  disabled: boolean;
}) {
  const records = useLedger(
      KEYS.records,
      "medical-records",
      medicalRecordSchema,
      validateRecordSet,
    ),
    owners = useLedger(
      KEYS.ownership,
      "record-ownership",
      recordAssignmentSchema,
      validateAssignmentSet,
    );
  const [sourceId, setSourceId] = useState(""),
    [basis, setBasis] = useState(""),
    [draft, setDraft] = useState<LegacyCopyDraft | null>(null),
    [ack, setAck] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [namespaceHold, setNamespaceHold] =
    useState<PatientNamespaceAudit | null>(null);
  const generation = useRef(0),
    active = useRef(true);
  const ownIds = new Set(
      owners.entries
        .filter((a) => a.personId === person.id)
        .map((a) => a.recordId),
    ),
    choices = records.entries.filter((r) => ownIds.has(r.id)),
    storageError = records.error || owners.error,
    blocked =
      disabled || busy || !records.ready || !owners.ready || !!storageError;
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      generation.current++;
    };
  }, []);
  useEffect(() => {
    generation.current++;
    setDraft(null);
    setAck(false);
    setBusy(false);
    setNamespaceHold(null);
  }, [snapshot.raw, snapshot.identity, records.stored, owners.stored]);
  function invalidate() {
    generation.current++;
    setDraft(null);
    setAck(false);
    setError("");
    setNotice("");
    setNamespaceHold(null);
  }
  async function preview() {
    invalidate();
    const token = ++generation.current;
    setBusy(true);
    try {
      const next = await prepareLegacyCopy(
        localStorage,
        person.id,
        sourceId,
        basis,
        snapshot,
      );
      if (active.current && token === generation.current) setDraft(next);
    } catch (e) {
      if (active.current && token === generation.current) {
        if (e instanceof PatientNamespaceHold) setNamespaceHold(e.audit);
        else setError(messageOf(e));
      }
    } finally {
      if (active.current && token === generation.current) setBusy(false);
    }
  }
  return (
    <Card>
      <SectionTitle
        icon={Copy}
        title="Copy a reviewed source"
        subtitle="Bring an existing source-register record into this person's notebook."
      />
      <p className="text-caption text-stone-500">
        A current attribution to {person.name} is required. The original record
        and its attribution stay unchanged; the default personal report is
        unchanged. The copy retains a frozen source projection and review
        receipt.
      </p>
      <p className="text-caption mt-3">
        <Link
          href="/records#record-ownership"
          className="underline text-copper-700"
        >
          Review attribution in the source register →
        </Link>
      </p>
      {disabled && (
        <p className="text-caption text-stone-500 mt-3">
          Create or renew the notebook identity review before copying.
        </p>
      )}
      {storageError && (
        <p role="alert" className="text-caption text-red-700 mt-3">
          Source register or attribution data could not be read. Copying is
          held; use their raw recovery backups before repairing them.
        </p>
      )}
      <div className="grid sm:grid-cols-2 gap-4 mt-5">
        <Field label="Attributed source record">
          <select
            className={fieldClass}
            value={sourceId}
            disabled={blocked}
            onChange={(e) => {
              invalidate();
              setSourceId(e.target.value);
            }}
          >
            <option value="">Choose a source…</option>
            {choices.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.kind}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Copy review basis">
          <textarea
            className={fieldClass}
            rows={3}
            maxLength={4000}
            value={basis}
            disabled={blocked}
            onChange={(e) => {
              invalidate();
              setBasis(e.target.value);
            }}
            placeholder="What did you check before preserving this source in the notebook?"
          />
        </Field>
      </div>
      {records.ready && owners.ready && !storageError && !choices.length && (
        <p className="text-caption text-stone-500 mt-3">
          No source-register records are attributed to this person. Review an
          attribution first; unassigned records are not copied automatically.
        </p>
      )}
      <button
        className={`${actionClass} mt-4`}
        disabled={blocked || !sourceId || !basis.trim()}
        onClick={preview}
      >
        Preview source copy
      </button>
      {draft && (
        <div className="mt-5 rounded-xl border border-copper/30 bg-cream-50 p-4">
          <div className="grid sm:grid-cols-2 gap-4 text-caption">
            <div>
              <p className="text-micro uppercase tracking-wider text-stone-500">
                Original source
              </p>
              <h3 className="font-serif text-[20px] mt-1">
                {draft.record.name}
              </h3>
              <p className="mt-2">
                {draft.record.kind} ·{" "}
                {draft.record.at || "Clinical date unknown"}
              </p>
              <p className="text-stone-500 mt-1">
                {draft.record.provider || "Provider not supplied"}
              </p>
            </div>
            <div>
              <p className="text-micro uppercase tracking-wider text-stone-500">
                Selected notebook
              </p>
              <p className="font-serif text-[20px] mt-1">{person.name}</p>
              <p className="mt-2">
                {draft.record.observations.length} source observations ·
                original units and missingness preserved
              </p>
              <p className="text-stone-500 mt-1">
                The original stays in the source register.
              </p>
            </div>
          </div>
          {draft.record.notes && (
            <p className="text-caption text-stone-500 mt-4 whitespace-pre-wrap">
              {draft.record.notes}
            </p>
          )}
          {!!draft.record.observations.length && (
            <>
              <ObservationTable record={draft.record} />
              <ReferenceAudit record={draft.record} />
            </>
          )}
          <CopyReceipt receipt={draft.receipt} />
          <label className="flex items-start gap-2 text-caption mt-4">
            <input
              type="checkbox"
              className="mt-1"
              checked={ack}
              disabled={busy}
              onChange={(e) => setAck(e.target.checked)}
            />
            I reviewed this copy for {person.name}. The original source and
            existing attribution will stay in the source register.
          </label>
          <div className="flex flex-wrap gap-2 mt-4">
            <button
              className={primaryClass}
              disabled={blocked || !ack}
              onClick={async () => {
                const token = ++generation.current;
                setBusy(true);
                setError("");
                setNotice("");
                try {
                  await commitLegacyCopy(
                    localStorage,
                    person.id,
                    draft,
                    () => active.current && token === generation.current,
                  );
                  if (!active.current) return;
                  setDraft(null);
                  setAck(false);
                  setSourceId("");
                  setBasis("");
                  setNotice(
                    "Reviewed source copied to this notebook. Original source and attribution preserved.",
                  );
                  window.dispatchEvent(new Event("symphony:data"));
                } catch (e) {
                  if (active.current) setError(messageOf(e));
                } finally {
                  if (active.current) setBusy(false);
                }
              }}
            >
              Copy reviewed source
            </button>
            <button
              className={actionClass}
              disabled={busy}
              onClick={invalidate}
            >
              Discard copy preview
            </button>
          </div>
        </div>
      )}
      {namespaceHold && <PatientNamespaceReview audit={namespaceHold} />}
      {error && (
        <p role="alert" className="text-caption text-red-700 mt-4">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-caption text-stone-600 mt-4">
          {notice}
        </p>
      )}
    </Card>
  );
}
