import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  medicalRecordSchema,
  parseFhirReport,
} from "../src/lib/medical-records";
import { canonicalProjection } from "../src/lib/record-ownership";
import {
  describePatientIdentity,
  auditPatientNamespaces,
  assertPatientNamespaceCompatibility,
  PatientNamespaceHold,
  patientNamespaceReport,
  PATIENT_NAMESPACE_METHOD,
} from "../src/lib/patient-namespaces";
import {
  appendNotebookSource,
  reviewNotebookOwner,
} from "../src/lib/person-medical";
import { familyProfileSchema } from "../src/lib/family-history";
const at = "2026-12-01T01:00:00Z",
  a = "https://source-a.example/fhir/Patient/123",
  b = "https://source-b.example/fhir/Patient/123";
const template = JSON.parse(
  readFileSync("docs/examples/medical-report-synthetic.fhir.json", "utf8"),
);
function source(uri = a, id = "incoming") {
  const bundle = structuredClone(template),
    patient = bundle.entry.find(
      (e: any) => e.resource.resourceType === "Patient",
    );
  patient.fullUrl = uri;
  patient.resource.id =
    uri.match(/\/Patient\/([A-Za-z0-9.-]{1,64})$/)?.[1] || "synthetic-person";
  for (const e of bundle.entry)
    if (e.resource.subject) e.resource.subject.reference = uri;
  const text = JSON.stringify(bundle);
  return parseFhirReport(bundle, {
    id,
    filename: "synthetic-namespace.fhir.json",
    sha256: createHash("sha256").update(text).digest("hex"),
    importedAt: at,
  });
}
const manual = () =>
  medicalRecordSchema.parse(
    JSON.parse(
      readFileSync(
        "docs/examples/record-ownership-sources-synthetic.json",
        "utf8",
      ),
    ).entries[0],
  );
test("RESTful descriptor preserves exact service base and case-sensitive logical ID", () => {
  assert.deepEqual(describePatientIdentity(a), {
    uri: a,
    kind: "RESTful Patient URI",
    namespace: "https://source-a.example/fhir/",
    logicalId: "123",
    supported: true,
  });
  assert.equal(
    describePatientIdentity("https://source-a.example/fhir/Patient/ABC.x-1")
      .logicalId,
    "ABC.x-1",
  );
});
test("URN and opaque HTTP identities do not acquire an invented server namespace or logical ID", () => {
  for (const uri of [
    "urn:uuid:12345678-1234-1234-1234-123456789abc",
    "https://source-a.example/opaque-key",
  ]) {
    const d = describePatientIdentity(uri);
    assert.equal(d.supported, true);
    assert.equal(d.namespace, null);
    assert.equal(d.logicalId, null);
  }
});
test("short, malformed, versioned, credential-bearing and contradictory resource identities are unsupported", () => {
  for (const uri of [
    "",
    "Patient/123",
    "http://",
    "urn:",
    "https://x.example/fhir/Patient/1?x=1",
    "https://x.example/fhir/Patient/1#x",
    "https://user:pass@x.example/fhir/Patient/1",
    "https://x.example/fhir/Patient/1/_history/2",
    "https://x.example/fhir/../Patient/1",
    "https://x.example/fhir/Observation/1",
  ])
    assert.equal(describePatientIdentity(uri).supported, false, uri);
});
test("first structured identity and exact URI equality pass only the namespace gate", () => {
  const first = auditPatientNamespaces([manual()], source());
  assert.equal(first.compatible, true);
  assert.equal(first.decision, "First declared Patient identity");
  assert.equal(first.input.existing.structuredSourceCount, 0);
  const same = auditPatientNamespaces([source(a, "saved")], source(a, "new"));
  assert.equal(same.compatible, true);
  assert.equal(same.decision, "Same exact declared URI");
  assert.match(same.explanation, /do not authenticate/);
});
test("hand-specified RESTful comparison matrix distinguishes namespace reuse from different local IDs", () => {
  const cases = [
    [b, "Reused logical ID across service bases"],
    [
      "https://source-a.example/fhir/Patient/456",
      "Different logical IDs within one service base",
    ],
    [
      "https://source-b.example/fhir/Patient/456",
      "Different service bases and logical IDs",
    ],
    [
      "https://source-a.example/fhir/Patient/ABC",
      "Different logical IDs within one service base",
    ],
  ];
  for (const [uri, decision] of cases) {
    const audit = auditPatientNamespaces([source(a, "saved")], source(uri));
    assert.equal(audit.compatible, false);
    assert.equal(audit.decision, decision);
    assert.throws(
      () =>
        assertPatientNamespaceCompatibility([source(a, "saved")], source(uri)),
      PatientNamespaceHold,
    );
  }
});
test("host casing, explicit ports, scheme changes and path spelling are never normalized into accepted aliases", () => {
  for (const uri of [
    "https://SOURCE-A.example/fhir/Patient/123",
    "https://source-a.example:443/fhir/Patient/123",
    "http://source-a.example/fhir/Patient/123",
    "https://source-a.example/FHIR/Patient/123",
    "https://source-a.example/fhir2/Patient/123",
  ])
    assert.equal(
      auditPatientNamespaces([source(a, "saved")], source(uri)).compatible,
      false,
      uri,
    );
  assert.equal(
    auditPatientNamespaces(
      [source(a, "saved")],
      source("https://source-a.example/fhir/Patient/123a"),
    ).compatible,
    false,
  );
});
test("distinct opaque identities stay unresolved; identical complete URNs remain literal equality", () => {
  const urn = "urn:uuid:12345678-1234-1234-1234-123456789abc",
    other = "urn:uuid:22345678-1234-1234-1234-123456789abc";
  assert.equal(
    auditPatientNamespaces([source(urn, "saved")], source(urn)).compatible,
    true,
  );
  for (const uri of [other, "https://source-a.example/opaque-key", a])
    assert.equal(
      auditPatientNamespaces([source(urn, "saved")], source(uri)).decision,
      "Distinct opaque identities",
    );
});
test("unsupported saved identities and multiple declared Patient identities fail closed without choosing a preferred source", () => {
  const legacy = { ...source(a, "old"), subject: "Patient/123" };
  assert.equal(
    auditPatientNamespaces([legacy], source()).decision,
    "Unsupported saved identity",
  );
  const mixed = auditPatientNamespaces(
    [source(a, "one"), source(b, "two")],
    source(a, "three"),
  );
  assert.equal(mixed.compatible, false);
  assert.equal(mixed.decision, "Multiple saved identities");
  assert.equal(mixed.input.existing.identities.length, 2);
  assert.equal(
    auditPatientNamespaces([], { ...source(), subject: "Patient/123" })
      .compatible,
    false,
  );
});
test("manual sources remain metadata and do not fabricate Patient equivalence or observations", () => {
  const m = manual(),
    audit = auditPatientNamespaces([source(a, "saved")], m);
  assert.equal(audit.decision, "Metadata-only source");
  assert.equal(audit.input.candidate.identity, null);
  assert.equal(m.observations.length, 0);
});
test("audit is deterministic under source ordering, preserves all source values and never pools clinical measurements", async () => {
  const records = [source(a, "z"), manual(), source(a, "a")],
    candidate = source(b),
    before = JSON.stringify({ records, candidate });
  const x = auditPatientNamespaces(records, candidate),
    y = auditPatientNamespaces([...records].reverse(), candidate);
  assert.deepEqual(x, y);
  assert.equal(x.input.existing.structuredSourceCount, 2);
  assert.deepEqual(x.input.existing.identities[0].sourceIds, ["a", "z"]);
  assert.equal(JSON.stringify({ records, candidate }), before);
  const report = await patientNamespaceReport(x, at);
  assert.equal(report.method, PATIENT_NAMESPACE_METHOD);
  assert.equal(
    report.inputSha256,
    createHash("sha256")
      .update(canonicalProjection(report.input))
      .digest("hex"),
  );
  assert.equal(JSON.stringify(report).includes("Synthetic marker"), false);
  assert.equal(JSON.stringify(report).includes('"observations"'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(report)), report);
});
test("report input hash changes with reviewed identity/source context, while generation time is separate", async () => {
  const x = auditPatientNamespaces([source(a, "saved")], source(b));
  const first = await patientNamespaceReport(x, at),
    later = await patientNamespaceReport(x, "2026-12-01T02:00:00Z");
  assert.equal(first.inputSha256, later.inputSha256);
  const changed = await patientNamespaceReport(
    auditPatientNamespaces(
      [source(a, "saved")],
      source("https://source-c.example/fhir/Patient/123"),
    ),
    at,
  );
  assert.notEqual(first.inputSha256, changed.inputSha256);
});
test("notebook append exposes a structured hold and keeps existing source projections and duplicate gates intact", async () => {
  const family = JSON.parse(
      readFileSync("docs/examples/family-profiles-synthetic.json", "utf8"),
    ),
    person = familyProfileSchema.parse({
      ...family.entries[0],
      parents: [],
      history: [],
    });
  const n = appendNotebookSource(
      await reviewNotebookOwner(person, "Synthetic identity review", null, at),
      source(a, "saved"),
      at,
    ),
    before = JSON.stringify(n);
  assert.throws(
    () => appendNotebookSource(n, source(b, "other"), at),
    (e: any) =>
      e instanceof PatientNamespaceHold &&
      e.audit.decision === "Reused logical ID across service bases",
  );
  assert.equal(JSON.stringify(n), before);
  assert.throws(
    () => appendNotebookSource(n, source(a, "saved"), at),
    /already saved/,
  );
});
test("bounded 5,000-source identity inventory reconciles exact counts and rejects duplicate IDs or oversize inputs", () => {
  const base = source(a, "base"),
    rows = Array.from({ length: 5000 }, (_, i) => ({
      ...base,
      id: `record-${i}`,
    }));
  const start = performance.now(),
    audit = auditPatientNamespaces(rows, source(b));
  assert.equal(audit.input.existing.sourceCount, 5000);
  assert.equal(audit.input.existing.structuredSourceCount, 5000);
  assert.equal(audit.input.existing.identities[0].sourceIds.length, 5000);
  assert.equal(audit.compatible, false);
  console.log(
    `Patient namespace 5,000-source reference: ${(performance.now() - start).toFixed(1)} ms (local descriptive timing, not patient matching accuracy).`,
  );
  assert.throws(
    () => auditPatientNamespaces([...rows, rows[0]], source()),
    /5,000/,
  );
  assert.throws(() => auditPatientNamespaces([base, base], source()), /unique/);
});
