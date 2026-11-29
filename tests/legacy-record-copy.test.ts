import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { familyProfileSchema } from "../src/lib/family-history";
import {
  medicalRecordSchema,
  parseFhirReport,
} from "../src/lib/medical-records";
import {
  prepareRecordAssignment,
  canonicalProjection,
} from "../src/lib/record-ownership";
import { KEYS } from "../src/lib/user-data";
import {
  prepareLegacyCopy,
  commitLegacyCopy,
} from "../src/lib/legacy-record-copy";
import {
  COPY_NOTEBOOK_FORMAT,
  PERSON_MEDICAL_METHOD,
  personNotebookKey,
  notebookIdentity,
  reviewNotebookOwner,
  parsePersonNotebook,
  appendNotebookSource,
  type PersonNotebook,
} from "../src/lib/person-medical";
const at = "2026-11-29T01:00:00Z";
const family = JSON.parse(
  readFileSync("docs/examples/family-profiles-synthetic.json", "utf8"),
);
const person = (id = "copy-person") =>
  familyProfileSchema.parse({
    ...family.entries[0],
    id,
    name: `Synthetic ${id}`,
    isIndex: false,
    parents: [],
    history: [],
  });
const manual = (id = "copy-source") =>
  medicalRecordSchema.parse({
    ...JSON.parse(
      readFileSync(
        "docs/examples/record-ownership-sources-synthetic.json",
        "utf8",
      ),
    ).entries[0],
    id,
  });
const fhir = () => {
  const text = readFileSync(
    "docs/examples/medical-report-synthetic.fhir.json",
    "utf8",
  );
  return parseFhirReport(JSON.parse(text), {
    id: "fhir-copy",
    filename: "synthetic.fhir.json",
    sha256: createHash("sha256").update(text).digest("hex"),
    importedAt: at,
  });
};
const ledger = (kind: string, entries: unknown[]) =>
  JSON.stringify({
    format: "symphony-ledger-v1",
    kind,
    updatedAt: at,
    entries,
  });
async function setup(record = manual()) {
  const p = person(),
    other = person("other-person"),
    map = new Map<string, string>(),
    storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };
  const assignment = await prepareRecordAssignment(
      record,
      p,
      "Synthetic original source attribution",
      at,
    ),
    notebook = await reviewNotebookOwner(
      p,
      "Synthetic notebook identity review",
      null,
      at,
    ),
    otherNotebook = await reviewNotebookOwner(
      other,
      "Synthetic other owner",
      null,
      at,
    );
  storage.setItem(KEYS.family, ledger("family-profiles", [p, other]));
  storage.setItem(KEYS.records, ledger("medical-records", [record]));
  storage.setItem(KEYS.ownership, ledger("record-ownership", [assignment]));
  storage.setItem(personNotebookKey(p.id), JSON.stringify(notebook));
  storage.setItem(personNotebookKey(other.id), JSON.stringify(otherNotebook));
  const snapshot = () => ({
    raw: storage.getItem(personNotebookKey(p.id)),
    identity: notebookIdentity(p),
  });
  const preview = () =>
    prepareLegacyCopy(
      storage,
      p.id,
      record.id,
      "Synthetic explicit copy review",
      snapshot(),
      at,
      "copy-event-a",
    );
  return {
    p,
    other,
    record,
    assignment,
    notebook,
    storage,
    map,
    snapshot,
    preview,
  };
}
test("reviewed copy preserves every source field, original stores, other owner and independently checked fingerprint", async () => {
  const s = await setup(fhir()),
    before = new Map(s.map),
    draft = await s.preview();
  assert.deepEqual(draft.record, s.record);
  assert.equal(
    draft.receipt.sourceDigest,
    createHash("sha256").update(canonicalProjection(s.record)).digest("hex"),
  );
  const result = await commitLegacyCopy(s.storage, s.p.id, draft);
  assert.equal(result.format, COPY_NOTEBOOK_FORMAT);
  assert.deepEqual(result.entries, [s.record]);
  assert.deepEqual(result.copyReceipts?.[0].attribution, s.assignment);
  for (const key of [
    KEYS.records,
    KEYS.ownership,
    KEYS.family,
    personNotebookKey(s.other.id),
  ])
    assert.equal(s.storage.getItem(key), before.get(key));
  assert.equal(result.entries[0].observations[0].quantity?.value, 0);
  assert.equal(result.entries[0].observations[1].quantity?.comparator, "<");
  assert.equal(result.entries[0].observations[2].quantity, null);
  assert.equal(result.entries[0].at, "2026-11-18T09:30:00+08:00");
  assert.equal(result.entries[0].sourceSha256, s.record.sourceSha256);
  assert.deepEqual(result.entries[0].referenceAudit, s.record.referenceAudit);
  assert.deepEqual(
    await parsePersonNotebook(JSON.parse(JSON.stringify(result)), s.p.id),
    result,
  );
});
test("v1 notebooks remain byte-projection compatible and receive no invented copy receipts", async () => {
  const s = await setup(),
    old = JSON.stringify(s.notebook),
    parsed = await parsePersonNotebook(JSON.parse(old), s.p.id);
  assert.equal(parsed.format, PERSON_MEDICAL_METHOD);
  assert.equal(parsed.copyReceipts, undefined);
  assert.equal(JSON.stringify(parsed), old);
  assert.deepEqual(
    await reviewNotebookOwner(s.p, "Renew unchanged profile", parsed, at),
    { ...parsed, owner: { ...parsed.owner, basis: "Renew unchanged profile" } },
  );
});
test("unassigned, differently attributed and changed-source links are held without modifying the notebook", async () => {
  for (const mode of [
    "unassigned",
    "other owner",
    "source changed",
    "profile changed",
  ]) {
    const s = await setup(),
      original = s.storage.getItem(personNotebookKey(s.p.id));
    if (mode === "unassigned")
      s.storage.setItem(KEYS.ownership, ledger("record-ownership", []));
    if (mode === "other owner")
      s.storage.setItem(
        KEYS.ownership,
        ledger("record-ownership", [
          await prepareRecordAssignment(
            s.record,
            s.other,
            "Other synthetic owner",
            at,
          ),
        ]),
      );
    if (mode === "source changed")
      s.storage.setItem(
        KEYS.records,
        ledger("medical-records", [
          { ...s.record, notes: "Changed source note" },
        ]),
      );
    if (mode === "profile changed")
      s.storage.setItem(
        KEYS.ownership,
        ledger("record-ownership", [
          { ...s.assignment, personDigest: "a".repeat(64) },
        ]),
      );
    await assert.rejects(s.preview(), /attribution|another person/i, mode);
    assert.equal(s.storage.getItem(personNotebookKey(s.p.id)), original);
  }
});
test("missing/corrupt sources, attributions, profiles and notebook are held instead of interpreted as an empty valid store", async () => {
  for (const key of [
    KEYS.records,
    KEYS.ownership,
    KEYS.family,
    personNotebookKey(person().id),
  ]) {
    const s = await setup();
    s.storage.setItem(key, "{unreadable");
    const before = new Map(s.map);
    await assert.rejects(s.preview());
    assert.deepEqual(s.map, before);
  }
  const s = await setup();
  s.storage.setItem(KEYS.records, ledger("medical-records", []));
  await assert.rejects(s.preview(), /missing/);
});
test("any source or attribution change after preview blocks confirmation and preserves current bytes", async () => {
  for (const key of [KEYS.records, KEYS.ownership]) {
    const s = await setup(),
      draft = await s.preview(),
      original = s.storage.getItem(personNotebookKey(s.p.id));
    s.storage.setItem(key, s.storage.getItem(key)! + "\n");
    await assert.rejects(
      commitLegacyCopy(s.storage, s.p.id, draft),
      /changed during copy review/,
    );
    assert.equal(s.storage.getItem(personNotebookKey(s.p.id)), original);
  }
});
test("profile, target notebook and selected-owner changes cannot redirect a reviewed copy", async () => {
  for (const mode of ["profile", "notebook", "selection"]) {
    const s = await setup(),
      draft = await s.preview();
    if (mode === "profile")
      s.storage.setItem(
        KEYS.family,
        ledger("family-profiles", [{ ...s.p, name: "Changed name" }, s.other]),
      );
    if (mode === "notebook")
      s.storage.setItem(
        personNotebookKey(s.p.id),
        JSON.stringify({ ...s.notebook, updatedAt: "2026-11-29T02:00:00Z" }),
      );
    const before = new Map(s.map);
    await assert.rejects(
      commitLegacyCopy(
        s.storage,
        mode === "selection" ? s.other.id : s.p.id,
        draft,
      ),
    );
    assert.deepEqual(s.map, before);
  }
  const s = await setup(),
    draft = await s.preview(),
    before = new Map(s.map);
  let checks = 0;
  await assert.rejects(
    commitLegacyCopy(s.storage, s.p.id, draft, () => ++checks === 1),
    /selected notebook changed/,
  );
  assert.deepEqual(s.map, before);
});
test("duplicate IDs and source tuples are rejected; multiple Patient identities are not merged during copying", async () => {
  const s = await setup(fhir());
  await commitLegacyCopy(s.storage, s.p.id, await s.preview());
  await assert.rejects(s.preview(), /already saved/);
  const changed = {
    ...s.record,
    id: "second-patient",
    subject: "https://other.example/fhir/Patient/other",
  };
  s.storage.setItem(KEYS.records, ledger("medical-records", [changed]));
  s.storage.setItem(
    KEYS.ownership,
    ledger("record-ownership", [
      await prepareRecordAssignment(
        changed,
        s.p,
        "Synthetic reviewed different subject",
        at,
      ),
    ]),
  );
  await assert.rejects(
    prepareLegacyCopy(
      s.storage,
      s.p.id,
      changed.id,
      "Checked",
      s.snapshot(),
      at,
      "second-event",
    ),
    /patient|subject/i,
  );
});
test("legacy FHIR without a captured audit or qualified Patient identity requires source re-import", async () => {
  for (const mode of ["audit absent", "short Patient"]) {
    const r = fhir();
    if (mode === "audit absent") delete r.referenceAudit;
    else r.subject = "Patient/synthetic-person";
    const s = await setup(r);
    await assert.rejects(
      s.preview(),
      /absolute Patient fullUrl|reference audit/,
    );
  }
});
test("copy receipt fault catalogue rejects altered values, inconsistent source hashes, wrong owners, duplicate events and wrong versions", async () => {
  const s = await setup(fhir()),
    n = await commitLegacyCopy(s.storage, s.p.id, await s.preview()),
    receipt = n.copyReceipts![0];
  const faults: [string, unknown][] = [
    [
      "source value changed",
      {
        ...n,
        entries: [
          {
            ...n.entries[0],
            observations: n.entries[0].observations.map((o, i) =>
              i === 0 ? { ...o, quantity: { ...o.quantity!, value: 999 } } : o,
            ),
          },
        ],
      },
    ],
    [
      "receipt hash changed",
      { ...n, copyReceipts: [{ ...receipt, sourceDigest: "b".repeat(64) }] },
    ],
    [
      "wrong owner",
      {
        ...n,
        copyReceipts: [
          {
            ...receipt,
            attribution: { ...receipt.attribution, personId: s.other.id },
          },
        ],
      },
    ],
    ["duplicate event", { ...n, copyReceipts: [receipt, receipt] }],
    [
      "unsupported method",
      { ...n, copyReceipts: [{ ...receipt, method: "unknown" }] },
    ],
    ["v1 with receipt", { ...n, format: PERSON_MEDICAL_METHOD }],
    ["v2 without receipt", { ...n, copyReceipts: undefined }],
    [
      "unrecognized field",
      { ...n, copyReceipts: [{ ...receipt, otherField: true }] },
    ],
  ];
  for (const [name, value] of faults)
    await assert.rejects(parsePersonNotebook(value, s.p.id), name);
});
test("removal and undo preserve historical receipts; a later reviewed re-copy adds a distinct event", async () => {
  const s = await setup(),
    n = await commitLegacyCopy(s.storage, s.p.id, await s.preview());
  const removed = await parsePersonNotebook({ ...n, entries: [] }, s.p.id);
  assert.equal(removed.copyReceipts?.length, 1);
  assert.deepEqual(
    (
      await parsePersonNotebook(
        appendNotebookSource(removed, s.record, at),
        s.p.id,
      )
    ).copyReceipts,
    n.copyReceipts,
  );
  s.storage.setItem(personNotebookKey(s.p.id), JSON.stringify(removed));
  const draft = await prepareLegacyCopy(
    s.storage,
    s.p.id,
    s.record.id,
    "Reviewed again after removal",
    s.snapshot(),
    at,
    "copy-event-b",
  );
  const result = await commitLegacyCopy(s.storage, s.p.id, draft);
  assert.equal(result.entries.length, 1);
  assert.deepEqual(
    result.copyReceipts?.map((r) => r.id),
    ["copy-event-a", "copy-event-b"],
  );
});
test("identity renewal preserves v2 format and historical attribution; later legacy edits do not rewrite frozen copies", async () => {
  const s = await setup(),
    n = await commitLegacyCopy(s.storage, s.p.id, await s.preview());
  const changed = { ...s.p, name: "New synthetic alias" },
    renewed = await reviewNotebookOwner(
      changed,
      "Rechecked same-ID source ownership",
      n,
      at,
    );
  assert.equal(renewed.format, COPY_NOTEBOOK_FORMAT);
  assert.deepEqual(renewed.copyReceipts, n.copyReceipts);
  assert.deepEqual(renewed.entries, n.entries);
  s.storage.setItem(
    KEYS.records,
    ledger("medical-records", [{ ...s.record, notes: "Later source edit" }]),
  );
  s.storage.setItem(KEYS.ownership, ledger("record-ownership", []));
  assert.deepEqual(await parsePersonNotebook(n, s.p.id), n);
});
test("tampered preview payload and failed writes do not modify original stores or target", async () => {
  const s = await setup(),
    draft = await s.preview(),
    before = new Map(s.map);
  await assert.rejects(
    commitLegacyCopy(s.storage, s.p.id, {
      ...draft,
      record: { ...draft.record, name: "Changed preview" },
    }),
    /reviewed copy changed/,
  );
  await assert.rejects(
    commitLegacyCopy(
      {
        ...s.storage,
        setItem: () => {
          throw new Error("Synthetic storage quota failure");
        },
      },
      s.p.id,
      draft,
    ),
    /quota failure/,
  );
  assert.deepEqual(s.map, before);
});
test("receipt validation retains 200 source snapshots and independent hashes without pooling observations", async () => {
  const s = await setup(),
    records = Array.from({ length: 200 }, (_, i) => manual(`source-${i}`)),
    receipts = await Promise.all(
      records.map(async (r, i) => {
        const attribution = await prepareRecordAssignment(
          r,
          s.p,
          "Synthetic scale case",
          at,
        );
        return {
          id: `event-${i}`,
          method: "symphony-record-copy-v1" as const,
          targetRecordId: r.id,
          sourceKind: "medical-records" as const,
          sourceLedgerUpdatedAt: at,
          sourceDigest: attribution.recordDigest,
          attribution,
          basis: "Synthetic preservation case",
          copiedAt: at,
        };
      }),
    );
  const started = performance.now();
  const parsed = await parsePersonNotebook(
    {
      ...s.notebook,
      format: COPY_NOTEBOOK_FORMAT,
      entries: records,
      copyReceipts: receipts,
    },
    s.p.id,
  );
  assert.equal(parsed.entries.length, 200);
  assert.equal(parsed.copyReceipts?.length, 200);
  assert.equal(
    parsed.entries.reduce((n, r) => n + r.observations.length, 0),
    0,
  );
  for (let i = 0; i < 200; i++)
    assert.equal(
      parsed.copyReceipts![i].sourceDigest,
      createHash("sha256")
        .update(canonicalProjection(records[i]))
        .digest("hex"),
    );
  console.log(
    `Copy receipts 200-source reference: ${(performance.now() - started).toFixed(1)} ms (local descriptive timing, not clinical performance).`,
  );
  await assert.rejects(
    parsePersonNotebook(
      { ...parsed, copyReceipts: Array(5001).fill(receipts[0]) },
      s.p.id,
    ),
  );
});
