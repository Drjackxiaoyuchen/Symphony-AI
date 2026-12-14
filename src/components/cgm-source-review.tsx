import Link from "next/link";
import { ClipboardList, AlertCircle } from "lucide-react";
import { Card } from "./ui/card";
import { cgmSourceReviewState, type CgmReport } from "@/lib/cgm-source-review";

const copy = {
  empty: [
    "No personal glucose data",
    "Import a glucose export to review its source details and clock times. Demo observations are not included here.",
  ],
  inconsistent: [
    "Import metadata needs review",
    "Some import details do not agree with the saved observations. Re-import the original export before relying on its source checks.",
  ],
  incomplete: [
    "Source checks incomplete",
    "Some import details or clock-time checks are unavailable. Keep the original export; re-import it to record missing details. Unavailable checks do not mean there are no issues.",
  ],
  "clock-review": [
    "Clock times need review",
    "Some local clock times are repeated or do not match the recorded import zone. Review the source export before choosing an interpretation.",
  ],
  excluded: [
    "Review excluded records",
    "Some source records were excluded during import. Review their reasons against the original export; the summary uses retained readings.",
  ],
  clear: [
    "No import conflicts detected",
    "The recorded import details agree internally and no local clock ambiguity was detected under the current zone rules. This does not verify the source clock or sensor accuracy.",
  ],
  duplicates: [
    "Review replaced timestamps",
    "Duplicate source timestamps were replaced by the last eligible value during import. Review the original export; replaced records cannot be reconstructed here.",
  ],
} as const;
const number = (n: number) =>
  new Intl.NumberFormat("en", { maximumFractionDigits: 3 }).format(n);
const utc = (instant: string) =>
  instant.replace("T", " ").replace(".000Z", " UTC").replace("Z", " UTC");
const policy = {
  recorded: "Recorded instants",
  "all-earlier": "All earlier",
  "all-later": "All later",
};
const summaryClass =
  "cursor-pointer rounded-lg py-3 font-medium text-copper-700 text-caption focus-visible:outline-offset-2";

export function CgmSourceReview({ data }: { data: CgmReport | null }) {
  const state = cgmSourceReviewState(data),
    [title, description] = copy[state];
  const p = data?.timestampAudit.provenance,
    d = data?.rowDiagnostics.diagnostics;
  const local = data?.localTimeAudit,
    sensitivity = data?.foldSensitivity;
  const excluded =
    d?.rejectedRecords ??
    (p
      ? p.counts.rejectedTimestampRecords + p.counts.rejectedGlucoseRecords
      : null);
  const rejectedExamples = d?.sample.slice(0, 5) || [],
    clockExamples = local?.examples.slice(0, 5) || [];
  return (
    <section
      aria-labelledby="glucose-source-review"
      id="source-review"
      className="scroll-mt-40"
    >
      <Card className="print-card min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <ClipboardList
              size={19}
              className="text-copper shrink-0"
              aria-hidden="true"
            />
            <h3 id="glucose-source-review" className="font-serif text-heading">
              Glucose source review
            </h3>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-micro font-medium ${state === "clear" || state === "empty" ? "border-cream-300 bg-cream-100 text-stone-700" : "border-copper/30 bg-copper-50 text-copper-700"}`}
          >
            {state !== "clear" && state !== "empty" && (
              <AlertCircle size={13} aria-hidden="true" />
            )}
            {title}
          </span>
        </div>
        <p className="mt-3 max-w-3xl text-caption text-stone-600">
          {description}
        </p>
        {!data ? (
          <Link href="/import" className="symphony-button-secondary mt-4">
            Import glucose data
          </Link>
        ) : (
          <>
            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-b border-cream-300 pb-5 text-caption">
              <Context label="Source file" value={data.source.filename} />
              <Context
                label="Recorded import zone"
                value={
                  p?.localTimeInterpretation?.timeZone ||
                  p?.deviceTimeZone ||
                  "Not recorded"
                }
              />
              <Context
                label="Report display zone"
                value={Intl.DateTimeFormat().resolvedOptions().timeZone}
              />
              {p?.localTimeInterpretation && (
                <Context
                  label="Declared repeated-time policy"
                  value={p.localTimeInterpretation.repeatedTimePolicy}
                />
              )}
            </dl>
            <dl className="mt-5 grid !grid-cols-2 gap-3 lg:!grid-cols-4">
              <Count
                label="Retained readings"
                value={number(data.readings.length)}
              />
              <Count
                label="Excluded records"
                value={excluded === null ? "Not recorded" : number(excluded)}
              />
              <Count
                label="Repeated clock times"
                value={
                  local?.status === "assessed" && local.counts
                    ? number(local.counts.repeatedLocalReadings)
                    : "Not assessed"
                }
              />
              <Count
                label="Blocked comparisons"
                value={
                  sensitivity?.status === "compared"
                    ? String(
                        sensitivity.scenarios.filter(
                          (s) => s.status === "blocked-collision",
                        ).length,
                      )
                    : sensitivity?.status === "not-needed"
                      ? "Not needed"
                      : "Not assessed"
                }
              />
            </dl>
            <p className="mt-4 text-micro text-stone-600">
              Import-zone information is a recorded assumption, not a confirmed
              source timezone. These checks do not correct missing data or
              change your saved readings.
            </p>
            <div className="mt-4 divide-y divide-cream-300 border-y border-cream-300">
              <details>
                <summary className={summaryClass}>
                  Review excluded records
                </summary>
                <div className="pb-4 text-caption text-stone-600">
                  {!d ? (
                    <p>
                      Detailed exclusion reasons are unavailable for this
                      import. Re-import the original file to record them.
                    </p>
                  ) : d.rejectedRecords === 0 ? (
                    <p>No records were excluded by the import gates.</p>
                  ) : (
                    <>
                      <p>
                        Showing {rejectedExamples.length} of{" "}
                        {number(d.rejectedRecords)} excluded records. The full
                        JSON report retains up to 200 examples; other excerpts
                        are omitted.
                      </p>
                      <p className="mt-2 text-micro">
                        Record numbers count nonempty parsed records, not
                        physical file lines. Excerpts may contain personal data.
                      </p>
                      <ol
                        className="mt-3 space-y-3"
                        aria-label="Excluded record examples"
                      >
                        {rejectedExamples.map((row) => (
                          <li
                            key={row.sourceRecord}
                            className="rounded-xl border border-cream-300 bg-cream-50 p-3"
                          >
                            <p className="font-medium text-stone-800">
                              Record {row.sourceRecord}
                            </p>
                            <p className="mt-1">
                              {data.rowDiagnostics.reasons[row.code]}
                            </p>
                            <dl className="mt-2 space-y-1 text-micro">
                              <Excerpt
                                label="Timestamp"
                                text={row.timestampText}
                                truncated={row.timestampTextTruncated}
                              />
                              <Excerpt
                                label="Glucose"
                                text={row.glucoseText}
                                truncated={row.glucoseTextTruncated}
                              />
                            </dl>
                          </li>
                        ))}
                      </ol>
                      <p className="mt-3 text-micro">
                        {number(d.rejectedRecords - rejectedExamples.length)}{" "}
                        additional excluded records are not displayed here.
                      </p>
                    </>
                  )}
                </div>
              </details>
              <details>
                <summary className={summaryClass}>
                  Review clock-time candidates
                </summary>
                <div className="pb-4 text-caption text-stone-600">
                  {!local?.counts ? (
                    <p>
                      Import-time timestamp provenance was not recorded or is
                      inconsistent. No source-zone assumptions were
                      reconstructed.
                    </p>
                  ) : clockExamples.length === 0 ? (
                    <p>
                      No repeated or mismatched local clock times were found
                      among assessed readings. Explicit-offset timestamps remain
                      fixed.
                    </p>
                  ) : (
                    <>
                      <p>
                        Showing {clockExamples.length} of{" "}
                        {number(
                          local.examples.length + (local.omittedExamples || 0),
                        )}{" "}
                        flagged retained readings. Candidates use the recorded
                        import zone and the current runtime’s zone rules.
                      </p>
                      <ol
                        className="mt-3 space-y-3"
                        aria-label="Clock-time examples"
                      >
                        {clockExamples.map((row) => (
                          <li
                            key={row.sourceRecord}
                            className="rounded-xl border border-cream-300 bg-cream-50 p-3"
                          >
                            <p className="font-medium text-stone-800">
                              Record {row.sourceRecord} ·{" "}
                              {row.classification === "repeated"
                                ? "Repeated clock time"
                                : row.classification === "skipped"
                                  ? "Skipped clock time"
                                  : row.classification === "unassessed"
                                    ? "Not assessed"
                                    : "Clock mismatch"}
                            </p>
                            <p className="mt-1 break-all font-mono text-micro">
                              {row.timestampExcerpt}
                              {row.timestampTextTruncated
                                ? "… (truncated)"
                                : ""}
                            </p>
                            <ul
                              className="mt-2 space-y-1 text-micro"
                              aria-label={`UTC candidates for record ${row.sourceRecord}`}
                            >
                              {row.candidateInstants.map((instant) => (
                                <li
                                  key={instant}
                                  className="break-all font-mono"
                                >
                                  {utc(instant)}
                                </li>
                              ))}
                            </ul>
                            <p className="mt-2 text-micro">
                              {row.recordedCandidate === "earlier" ||
                              row.recordedCandidate === "later"
                                ? `Stored choice: ${row.recordedCandidate}. Source evidence is needed to resolve this time.`
                                : row.recordedCandidate === null
                                  ? "Candidates could not be assessed."
                                  : "The stored instant does not match these zone-rule candidates."}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </>
                  )}
                </div>
              </details>
              <details>
                <summary className={summaryClass}>
                  Compare earlier / later assumptions
                </summary>
                <div className="pb-4 text-caption text-stone-600">
                  <p>
                    Hypothetical assignments of retained readings. These two
                    policies are not exhaustive uncertainty bounds or automatic
                    corrections; a mixed assignment can fall outside their
                    results.
                  </p>
                  {sensitivity?.status === "compared" ? (
                    <>
                      <p className="mt-2">
                        {sensitivity.repeatedReadings} repeated readings are
                        included, even when only some examples are displayed
                        above.
                      </p>
                      <p className="mt-2 text-micro">
                        Each row re-infers cadence and its own observation
                        window. Display values are rounded; full precision is in
                        JSON. On small screens, scroll within the table.
                      </p>
                      <div
                        role="region"
                        aria-label="Clock assignment comparisons"
                        tabIndex={0}
                        className="mt-3 overflow-x-auto rounded-xl border border-cream-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-copper"
                      >
                        <table className="w-full min-w-[680px] text-left text-caption">
                          <caption className="px-3 py-2 text-left text-micro text-stone-600">
                            Hypothetical clock assignments
                          </caption>
                          <thead className="bg-cream-100 text-stone-700">
                            <tr>
                              {[
                                "Assignment",
                                "Mean (mmol/L)",
                                "In range (%)",
                                "Cadence (min)",
                                "Observed (min)",
                                "Window (min)",
                              ].map((t) => (
                                <th
                                  key={t}
                                  scope="col"
                                  className="px-3 py-2 font-medium"
                                >
                                  {t}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sensitivity.scenarios.map((s) => (
                              <tr
                                key={s.policy}
                                className="border-t border-cream-300"
                              >
                                <th
                                  scope="row"
                                  className="px-3 py-3 font-medium text-stone-800"
                                >
                                  {policy[s.policy]}
                                </th>
                                {s.metrics ? (
                                  [
                                    s.metrics.meanMmolL,
                                    s.metrics.tirPercent,
                                    s.metrics.cadenceMinutes,
                                    s.metrics.observedMinutes,
                                    s.metrics.windowMinutes,
                                  ].map((n, i) => (
                                    <td
                                      key={i}
                                      className="px-3 py-3 tabular-nums"
                                    >
                                      {number(n)}
                                    </td>
                                  ))
                                ) : (
                                  <td
                                    colSpan={5}
                                    className="px-3 py-3 text-copper-700"
                                  >
                                    Blocked: {s.collisionGroups} timestamp
                                    collision{" "}
                                    {s.collisionGroups === 1
                                      ? "group"
                                      : "groups"}
                                    , involving {s.collisionReadings} readings.
                                    No values discarded.
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <p className="mt-3 rounded-xl bg-cream-100 p-3">
                      {sensitivity?.status === "not-needed"
                        ? "No retained repeated local times need a comparison."
                        : "Comparison unavailable: complete, consistent source-time checks are required first."}
                    </p>
                  )}
                </div>
              </details>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-micro text-stone-600">
              <p>
                Full audit details and hypothetical comparisons are included in
                the JSON report.
              </p>
              <Link
                href="/import"
                className="symphony-button-secondary no-print"
              >
                Review imports
              </Link>
            </div>
          </>
        )}
      </Card>
    </section>
  );
}
function Context({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 max-w-full">
      <dt className="text-micro text-stone-600">{label}</dt>
      <dd className="mt-0.5 break-all font-medium text-stone-800">{value}</dd>
    </div>
  );
}
function Count({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-cream-100 px-4 py-3">
      <dt className="text-micro text-stone-600">{label}</dt>
      <dd className="mt-1 text-title font-medium text-stone-800 tabular-nums">
        {value}
      </dd>
    </div>
  );
}
function Excerpt({
  label,
  text,
  truncated,
}: {
  label: string;
  text: string | null;
  truncated: boolean;
}) {
  return (
    <div>
      <dt className="inline font-medium">{label}: </dt>
      <dd className="inline break-all font-mono">
        {text === null ? "Column absent" : text === "" ? "Empty field" : text}
        {truncated ? "… (truncated)" : ""}
      </dd>
    </div>
  );
}
