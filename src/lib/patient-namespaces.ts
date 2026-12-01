import { medicalRecordSchema, type MedicalRecord } from "./medical-records";
import { buildReferenceResolver } from "./fhir-references";
import { projectionDigest } from "./record-ownership";

export const PATIENT_NAMESPACE_METHOD = "symphony-patient-namespace-v1";
export type PatientIdentity = {
  uri: string;
  kind:
    | "RESTful Patient URI"
    | "URN"
    | "Opaque HTTP(S) URI"
    | "Unsupported identity";
  namespace: string | null;
  logicalId: string | null;
  supported: boolean;
};
export function describePatientIdentity(uri: string): PatientIdentity {
  const unsupported: PatientIdentity = {
    uri,
    kind: "Unsupported identity",
    namespace: null,
    logicalId: null,
    supported: false,
  };
  if (!/^(https?:\/\/|urn:)/i.test(uri)) return unsupported;
  try {
    buildReferenceResolver([
      { fullUrl: uri, resource: { resourceType: "Patient" } },
    ]);
  } catch {
    return unsupported;
  }
  const rest = uri.match(
    /^(https?:\/\/[^?#]+\/)Patient\/([A-Za-z0-9.-]{1,64})$/,
  );
  return {
    uri,
    kind: rest
      ? "RESTful Patient URI"
      : /^urn:/i.test(uri)
        ? "URN"
        : "Opaque HTTP(S) URI",
    namespace: rest?.[1] || null,
    logicalId: rest?.[2] || null,
    supported: true,
  };
}
export function auditPatientNamespaces(
  current: MedicalRecord[],
  incoming: MedicalRecord,
) {
  if (current.length > 5000)
    throw new Error("Audit at most 5,000 notebook sources.");
  const rows = current.map((r) => medicalRecordSchema.parse(r)),
    candidate = medicalRecordSchema.parse(incoming);
  if (new Set(rows.map((r) => r.id)).size !== rows.length)
    throw new Error("Source IDs must be unique for a namespace audit.");
  const subjects = new Map<string, string[]>();
  for (const r of rows) {
    if (r.origin !== "FHIR R4 subset") continue;
    const ids = subjects.get(r.subject);
    if (ids) ids.push(r.id);
    else subjects.set(r.subject, [r.id]);
  }
  const identities = [...subjects]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([uri, ids]) => ({
      identity: describePatientIdentity(uri),
      sourceIds: ids.sort(),
    }));
  const input = {
    existing: {
      sourceCount: rows.length,
      structuredSourceCount: identities.reduce(
        (n, r) => n + r.sourceIds.length,
        0,
      ),
      identities,
    },
    candidate: {
      sourceId: candidate.id,
      origin: candidate.origin,
      sourceFile: candidate.sourceFile,
      sourceSha256: candidate.sourceSha256,
      identity:
        candidate.origin === "FHIR R4 subset"
          ? describePatientIdentity(candidate.subject)
          : null,
    },
  };
  function result(decision: string, compatible: boolean, explanation: string) {
    return {
      method: PATIENT_NAMESPACE_METHOD,
      input,
      decision,
      compatible,
      explanation,
    };
  }
  const next = input.candidate.identity;
  if (!next)
    return result(
      "Metadata-only source",
      true,
      "This source declares no structured FHIR Patient identity. No patient equivalence is inferred.",
    );
  if (!next.supported)
    return result(
      "Unsupported incoming identity",
      false,
      "Supply an absolute Patient fullUrl supported by the offline resolver; short IDs and malformed references cannot establish a cross-import scope.",
    );
  if (identities.some((r) => !r.identity.supported))
    return result(
      "Unsupported saved identity",
      false,
      "A saved source has an unsupported identity. Preserve its backup and re-import the original source before adding structured reports.",
    );
  if (identities.length > 1)
    return result(
      "Multiple saved identities",
      false,
      "The saved sources already declare multiple Patient identities. No source is selected or merged automatically.",
    );
  if (!identities.length)
    return result(
      "First declared Patient identity",
      true,
      "There is no saved structured Patient identity to compare. Review the source against the selected person; this does not verify identity.",
    );
  const previous = identities[0].identity;
  if (previous.uri === next.uri)
    return result(
      "Same exact declared URI",
      true,
      "The complete Patient URI is identical. Other source gates and your patient review still apply; matching URIs do not authenticate a person.",
    );
  if (previous.namespace && next.namespace) {
    if (previous.namespace === next.namespace)
      return result(
        "Different logical IDs within one service base",
        false,
        "These sources declare different Patient IDs under the same service base. A shared server does not establish the same person.",
      );
    if (previous.logicalId === next.logicalId)
      return result(
        "Reused logical ID across service bases",
        false,
        "The same short Patient ID occurs under different declared service bases. The short ID cannot establish that the sources refer to the same person.",
      );
    return result(
      "Different service bases and logical IDs",
      false,
      "Both the declared service base and Patient ID differ. Source-specific identity evidence is needed before considering an alias.",
    );
  }
  return result(
    "Distinct opaque identities",
    false,
    "At least one URI has no inferred RESTful service base. Different URNs or opaque URLs are not treated as aliases.",
  );
}
export type PatientNamespaceAudit = ReturnType<typeof auditPatientNamespaces>;
export class PatientNamespaceHold extends Error {
  constructor(public audit: PatientNamespaceAudit) {
    super(`Patient identity review held: ${audit.explanation}`);
    this.name = "PatientNamespaceHold";
  }
}
export function assertPatientNamespaceCompatibility(
  current: MedicalRecord[],
  candidate: MedicalRecord,
) {
  const audit = auditPatientNamespaces(current, candidate);
  if (!audit.compatible) throw new PatientNamespaceHold(audit);
  return audit;
}
export async function patientNamespaceReport(
  audit: PatientNamespaceAudit,
  generatedAt = new Date().toISOString(),
) {
  return {
    format: "symphony-patient-namespace-audit-v1",
    product: "Symphony AI",
    generatedAt,
    method: audit.method,
    input: audit.input,
    inputSha256: await projectionDigest(audit.input),
    result: {
      decision: audit.decision,
      compatible: audit.compatible,
      explanation: audit.explanation,
    },
    scope:
      "Selected notebook and one incoming source only. Literal URI compatibility, not clinical patient matching or an accepted alias. No normalization, network lookup, Patient.link traversal or probabilistic linkage. Other import and ownership gates remain required.",
    fingerprint:
      "Canonical identity-comparison input, not original file bytes or a signature. This report is a local review artifact and cannot authorize an alias or bypass an import hold.",
  };
}
