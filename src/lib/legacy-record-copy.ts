import { familyProfileSchema, validateFamilyProfiles } from "./family-history";
import {
  medicalRecordSchema,
  validateRecordSet,
  type MedicalRecord,
} from "./medical-records";
import {
  recordAssignmentSchema,
  validateAssignmentSet,
  reviewRecordAssignments,
  canonicalProjection,
} from "./record-ownership";
import { parseLedger } from "./personal-ledgers";
import { KEYS } from "./user-data";
import {
  COPY_NOTEBOOK_FORMAT,
  RECORD_COPY_METHOD,
  recordCopyReceiptSchema,
  parsePersonNotebook,
  notebookIsCurrent,
  appendNotebookSource,
  assertNotebookSnapshot,
  commitPersonNotebook,
  type RecordCopyReceipt,
  type NotebookStorage,
  type NotebookSnapshot,
} from "./person-medical";

export type LegacyCopyDraft = {
  snapshot: NotebookSnapshot & {
    recordsRaw: string | null;
    ownershipRaw: string | null;
  };
  record: MedicalRecord;
  receipt: RecordCopyReceipt;
};
function assertLegacyBytes(
  storage: NotebookStorage,
  expected: LegacyCopyDraft["snapshot"],
) {
  if (
    storage.getItem(KEYS.records) !== expected.recordsRaw ||
    storage.getItem(KEYS.ownership) !== expected.ownershipRaw
  )
    throw new Error(
      "Source records or attributions changed during copy review. Preview again; the original was not modified.",
    );
}
export async function prepareLegacyCopy(
  storage: NotebookStorage,
  personId: string,
  recordId: string,
  basis: string,
  expected: NotebookSnapshot,
  at = new Date().toISOString(),
  receiptId: string = crypto.randomUUID(),
): Promise<LegacyCopyDraft> {
  assertNotebookSnapshot(storage, personId, expected);
  if (expected.raw === null)
    throw new Error("Create and review this person's notebook before copying.");
  const recordsRaw = storage.getItem(KEYS.records),
    ownershipRaw = storage.getItem(KEYS.ownership),
    familyRaw = storage.getItem(KEYS.family);
  const records =
    recordsRaw === null
      ? null
      : parseLedger(
          JSON.parse(recordsRaw),
          "medical-records",
          medicalRecordSchema,
        );
  const ownership =
    ownershipRaw === null
      ? null
      : parseLedger(
          JSON.parse(ownershipRaw),
          "record-ownership",
          recordAssignmentSchema,
        );
  if (!familyRaw)
    throw new Error("Restore the matching Family Hub profile before copying.");
  const family = parseLedger(
    JSON.parse(familyRaw),
    "family-profiles",
    familyProfileSchema,
  );
  validateFamilyProfiles(family.entries);
  validateRecordSet(records?.entries || []);
  validateAssignmentSet(ownership?.entries || []);
  const person = family.entries.find((p) => p.id === personId),
    record = records?.entries.find((r) => r.id === recordId);
  if (!person || !record || !records)
    throw new Error(
      "The selected profile or original source is missing. Review the current source register.",
    );
  const review = await reviewRecordAssignments(
    records.entries,
    family.entries,
    ownership?.entries || [],
  );
  const link = review.rows.find((r) => r.assignment.recordId === recordId);
  if (!link)
    throw new Error(
      "Review an explicit attribution in the source register before copying this record.",
    );
  if (link.assignment.personId !== personId)
    throw new Error(
      "The source is attributed to another person. It cannot be reassigned by copying.",
    );
  if (link.status !== "current")
    throw new Error(
      `Attribution held: ${link.status}. Re-review the source attribution before copying.`,
    );
  const notebook = await parsePersonNotebook(
    JSON.parse(expected.raw),
    personId,
  );
  if (!notebookIsCurrent(notebook, person))
    throw new Error("Renew the notebook identity review before copying.");
  const receipt = recordCopyReceiptSchema.parse({
    id: receiptId,
    method: RECORD_COPY_METHOD,
    targetRecordId: record.id,
    sourceKind: "medical-records",
    sourceLedgerUpdatedAt: records.updatedAt,
    sourceDigest: link.assignment.recordDigest,
    attribution: link.assignment,
    basis,
    copiedAt: at,
  });
  const candidate = appendNotebookSource(notebook, record, at);
  await parsePersonNotebook(
    {
      ...candidate,
      format: COPY_NOTEBOOK_FORMAT,
      copyReceipts: [...(notebook.copyReceipts || []), receipt],
    },
    personId,
  );
  const snapshot = { ...expected, recordsRaw, ownershipRaw };
  assertLegacyBytes(storage, snapshot);
  assertNotebookSnapshot(storage, personId, expected);
  return { snapshot, record, receipt };
}
export async function commitLegacyCopy(
  storage: NotebookStorage,
  personId: string,
  draft: LegacyCopyDraft,
  isActive: () => boolean = () => true,
) {
  assertLegacyBytes(storage, draft.snapshot);
  const fresh = await prepareLegacyCopy(
    storage,
    personId,
    draft.record.id,
    draft.receipt.basis,
    draft.snapshot,
    draft.receipt.copiedAt,
    draft.receipt.id,
  );
  if (
    canonicalProjection(fresh.record) !== canonicalProjection(draft.record) ||
    canonicalProjection(fresh.receipt) !== canonicalProjection(draft.receipt)
  )
    throw new Error(
      "The reviewed copy changed. Preview again before confirming.",
    );
  const notebook = await parsePersonNotebook(
    JSON.parse(draft.snapshot.raw!),
    personId,
  );
  const next = appendNotebookSource(
    notebook,
    fresh.record,
    fresh.receipt.copiedAt,
  );
  return commitPersonNotebook(
    storage,
    personId,
    draft.snapshot,
    {
      ...next,
      format: COPY_NOTEBOOK_FORMAT,
      copyReceipts: [...(notebook.copyReceipts || []), fresh.receipt],
    },
    () => {
      if (!isActive()) return false;
      assertLegacyBytes(storage, draft.snapshot);
      return true;
    },
  );
}
