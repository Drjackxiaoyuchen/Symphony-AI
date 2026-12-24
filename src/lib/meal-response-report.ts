import {
  responseChartRows,
  mealPairChartRows,
  mealResponseCsvRows,
  mealPhaseSummary,
  type prepareMealResponseReport,
} from "./meal-response";
import { activityRows, activityShadingRanges } from "./meal-activity";
type Report = Awaited<ReturnType<typeof prepareMealResponseReport>>;
export function mealResponseReportCsvRows(report: Report): unknown[][] {
  const base = mealResponseCsvRows(
    report.events,
    report.context.origin,
    report.context.timeZone,
  );
  return [
    [
      ...base[0],
      "cgm_source_file",
      "cgm_uploaded_at",
      "analysis_input_sha256",
      "export_generated_at",
      "comparison_reference_meal_id",
      "comparison_direction",
      "difference_positive_iauc_mmol_min_l",
      "difference_peak_rise_mmol_l",
      "first_hour_positive_iauc_mmol_min_l",
      "second_hour_positive_iauc_mmol_min_l",
      "second_hour_positive_area_percent",
      "at_60_mmol_l",
      "activity_source_state",
      "completed_post_meal_union_minutes",
      "activity_source_sha256",
      "combined_input_sha256",
      "activity_filter",
    ],
    ...base.slice(1).map((row) => {
      const phase = mealPhaseSummary(
        report.events.find((e) => e.meal.id === row[0])!,
      );
      const activity = report.activityContext?.contexts.find(
        (c) => c.mealId === row[0],
      );
      return [
        ...row,
        report.source.sourceFile ?? null,
        report.source.uploadedAt,
        report.inputSha256,
        report.generatedAt,
        ...(report.comparison && row[0] === report.comparison.selectedId
          ? [
              report.comparison.referenceId,
              report.comparison.direction,
              report.comparison.quantities.find((q) => q.key === "iAuc")!
                .difference,
              report.comparison.quantities.find((q) => q.key === "peakRise")!
                .difference,
            ]
          : [null, null, null, null]),
        phase?.earlyIAuc ?? null,
        phase?.lateIAuc ?? null,
        phase?.lateShare ?? null,
        phase?.at60 ?? null,
        activity?.sourceState ?? "not-captured",
        activity?.postMealMinutes ?? null,
        report.activityContext?.sourceSha256 ?? null,
        report.activityContext?.combinedInputSha256 ?? null,
        report.context.filters.activity ?? "all",
      ];
    }),
  ];
}
export function mealTimingReportCsvRows(report: Report): unknown[][] {
  return [
    [
      "meal_id",
      "offset_minutes",
      "hypothetical_meal_at_utc",
      "status",
      "reason",
      "baseline_mmol_l",
      "baseline_samples",
      "support_minutes",
      "other_intake_count",
      "positive_iauc_mmol_min_l",
      "difference_from_recorded_iauc_mmol_min_l",
      "data_origin",
      "display_time_zone",
      "source_sha256",
      "generated_at",
      "activity_filter",
      "method",
    ],
    ...(report.selectedInsights?.timing?.scenarios ?? []).map((s) => [
      report.selectedInsights.timing!.selectedMealId,
      s.offsetMinutes,
      s.mealAt,
      s.status,
      s.reason,
      s.baseline,
      s.baselineCount,
      s.supportMinutes,
      s.overlapCount,
      s.metrics?.iAuc ?? null,
      s.areaDifference,
      report.context.origin,
      report.context.timeZone,
      report.inputSha256,
      report.generatedAt,
      report.context.filters.activity ?? "all",
      report.selectedInsights.method,
    ]),
  ];
}
export function mealActivityReportCsvRows(report: Report): unknown[][] {
  const activity = report.activityContext;
  if (!activity)
    return [
      ["activity_context", "reason"],
      ["not-captured", "This report did not capture an activity source."],
    ];
  const rows = activityRows(activity.contexts, activity.input);
  return [
    [
      ...rows[0],
      "data_origin",
      "display_time_zone",
      "activity_source_updated_at",
      "activity_source_sha256",
      "combined_input_sha256",
      "generated_at",
      "activity_filter",
      "activity_source_reason",
    ],
    ...rows
      .slice(1)
      .map((row) => [
        ...row,
        report.context.origin,
        report.context.timeZone,
        activity.input.updatedAt,
        activity.sourceSha256,
        activity.combinedInputSha256,
        report.generatedAt,
        report.context.filters.activity ?? "all",
        activity.input.reason ?? null,
      ]),
  ];
}
const escape = (v: unknown) =>
  String(v ?? "—").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const fmt = (v: number | null | undefined, d = 1) =>
  v == null ? "—" : v.toFixed(d);
function reportSvg(report: Report) {
  const selected = report.events.find(
    (e) => e.meal.id === report.context.selectedMealId,
  );
  if (!selected) return "";
  const reference = report.comparison
      ? report.events.find((e) => e.meal.id === report.comparison!.referenceId)
      : undefined,
    peers = report.events.filter(
      (e) => e.recipeKey === selected.recipeKey && e.status === "ready",
    ),
    incremental = selected.baseline !== null,
    rows = reference
      ? mealPairChartRows(selected, reference, incremental)
      : responseChartRows(selected, peers, incremental),
    value = (r: (typeof rows)[number], key: string): number | null =>
      (r as unknown as Record<string, number | null>)[key] ?? null,
    keys = reference ? ["value", "reference"] : ["value"],
    values = rows.flatMap((r) =>
      keys.flatMap((key) => (value(r, key) === null ? [] : [value(r, key)!])),
    );
  if (!values.length)
    return "<p>No supported curve available for this meal.</p>";
  const min = Math.min(incremental ? 0 : Math.min(...values), ...values) - 0.3,
    max = Math.max(...values) + 0.4,
    x = (t: number) => 45 + ((t + 30) / 150) * 650,
    y = (v: number) => 230 - ((v - min) / (max - min)) * 200;
  const shading = activityShadingRanges(
    report.activityContext?.contexts.find((c) => c.mealId === selected.meal.id),
  )
    .map(
      ([a, b]) =>
        `<rect x="${x(a)}" y="20" width="${x(b) - x(a)}" height="210" fill="#6A8061" fill-opacity="0.12"/>`,
    )
    .join("");
  const lines = keys
    .map((key, i) => {
      const segments: string[] = [];
      let points: string[] = [];
      for (const r of rows) {
        const v = value(r, key);
        if (v === null) {
          if (points.length) segments.push(points.join(" "));
          points = [];
        } else points.push(`${x(r.minute).toFixed(2)},${y(v).toFixed(2)}`);
      }
      if (points.length) segments.push(points.join(" "));
      return segments
        .map(
          (p) =>
            `<polyline points="${p}" fill="none" stroke="${i ? "#7B8FA4" : "#8A644B"}" stroke-width="2.8" ${i ? 'stroke-dasharray="7 4"' : ""}/>`,
        )
        .join("");
    })
    .join("");
  return `<svg viewBox="0 0 720 275" role="img" aria-label="${reference ? "Two occasion comparison" : "Selected glucose response"}; minutes relative to meal"><rect x="45" y="20" width="130" height="210" fill="#F3F1ED"/>${shading}${[-30, 0, 30, 60, 90, 120].map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="20" y2="230" stroke="#E8E0D4"/><text x="${x(t)}" y="253" text-anchor="middle" font-size="12" fill="#716C66">${t === 0 ? "Meal" : t}</text>`).join("")}<line x1="45" x2="695" y1="230" y2="230" stroke="#B8ADA0"/>${incremental ? `<line x1="45" x2="695" y1="${y(0)}" y2="${y(0)}" stroke="#A59A8D" stroke-dasharray="4 4"/>` : ""}<text x="4" y="25" font-size="11" fill="#716C66">${fmt(max)}</text><text x="4" y="230" font-size="11" fill="#716C66">${fmt(min)}</text>${lines}<text x="370" y="273" text-anchor="middle" font-size="12" fill="#716C66">Minutes relative to meal · ${incremental ? "change from own baseline" : "glucose"} (mmol/L)</text></svg>`;
}
function pairHtml(report: Report) {
  const pair = report.comparison;
  if (!pair) return "";
  const selected = report.events.find((e) => e.meal.id === pair.selectedId)!,
    reference = report.events.find((e) => e.meal.id === pair.referenceId)!;
  return `<h3>Same recipe · two occasions</h3><p>Solid / selected: ${escape(selected.meal.at)}. Dashed / reference: ${escape(reference.meal.at)}.</p><div class="table-wrap"><table><thead><tr><th>Quantity</th><th>Selected</th><th>Reference</th><th>Difference (selected − reference)</th></tr></thead><tbody>${pair.quantities.map((q) => `<tr><td>${escape(q.label)} (${escape(q.unit)})</td><td>${fmt(q.selected, 2)}</td><td>${fmt(q.reference, 2)}</td><td>${q.difference > 0 ? "+" : ""}${fmt(q.difference, 2)}</td></tr>`).join("")}</tbody></table></div><p class="muted">${escape(pair.interpretation)}</p>`;
}
function insightsHtml(report: Report) {
  const insights = report.selectedInsights;
  if (!insights?.timing) return "";
  const phase = insights.phases;
  return `<h2>Response anatomy & meal-time sensitivity</h2>${phase ? `<p>First hour positive area: <strong>${fmt(phase.earlyIAuc)} mmol·min/L</strong>. Second hour: <strong>${fmt(phase.lateIAuc)} mmol·min/L</strong>. Second-hour share: ${phase.lateShare === null ? "undefined (zero total positive area)" : `${fmt(phase.lateShare)}%`}. At 60 min: ${fmt(phase.at60, 2)} mmol/L. Both partitions use the original pre-meal baseline; they do not identify digestion speed or metabolic health.</p>` : "<p>Partitioned areas withheld because the recorded response is ineligible.</p>"}<p>${escape(insights.timing.interpretation)}</p><div class="table-wrap"><table><thead><tr><th>Shift (min)</th><th>Hypothetical UTC start</th><th>Status / reason</th><th>Baseline (mmol/L)</th><th>Support (min)</th><th>Positive iAUC (mmol·min/L)</th><th>Area difference from recorded</th></tr></thead><tbody>${insights.timing.scenarios.map((s) => `<tr><td>${s.offsetMinutes === 0 ? "0 (recorded)" : s.offsetMinutes}</td><td>${escape(s.mealAt)}</td><td>${escape(s.status)}<br>${escape(s.reason)}</td><td>${fmt(s.baseline, 2)}</td><td>${fmt(s.supportMinutes, 0)}</td><td>${fmt(s.metrics?.iAuc)}</td><td>${fmt(s.areaDifference)}</td></tr>`).join("")}</tbody></table></div><p class="muted">Method ${escape(insights.method)} · <a href="https://github.com/Drjackxiaoyuchen/Symphony-AI/blob/main/docs/methods/meal-insights-v1.md">Methods and numerical validation</a>.</p>`;
}
function activityHtml(report: Report) {
  const activity = report.activityContext;
  if (!activity) return "";
  const selected = activity.contexts.find(
      (c) => c.mealId === report.context.selectedMealId,
    ),
    reference = activity.contexts.find(
      (c) => c.mealId === report.comparison?.referenceId,
    );
  if (!selected) return "";
  return `<h2>Activity alongside this meal</h2><p>Source state: ${escape(activity.input.state)}. Completed unique logged minutes: before meal ${fmt(selected.baselineMinutes)}, first hour ${fmt(selected.firstHourMinutes)}, second hour ${fmt(selected.secondHourMinutes)}; total post-meal ${fmt(selected.postMealMinutes)} min. Overlapping intervals count once; planned sessions are excluded. Green curve shading shows selected completed intervals.</p>${reference ? `<p>Reference occasion: ${fmt(reference.postMealMinutes)} logged post-meal min. These are recorded contexts, not an exercise-effect estimate.</p>` : ""}<div class="table-wrap"><table><thead><tr><th>Session</th><th>Status / type</th><th>Start / end UTC</th><th>Minutes relative to meal</th></tr></thead><tbody>${selected.sessions.map((s) => `<tr><td>${escape(s.name)}</td><td>${escape(s.status)} / ${escape(s.type)}</td><td>${escape(s.start)} / ${escape(s.end)}</td><td>${fmt(s.startMinute)} / ${fmt(s.endMinute)}</td></tr>`).join("")}</tbody></table></div><p>${escape(activity.limitation)}</p><p class="muted">${escape(activity.input.reason || "")} Full-input JSON includes all captured activity records, including outside these filters. Activity source SHA-256: <span class="break">${escape(activity.sourceSha256)}</span>. Combined CGM/meal/activity input SHA-256: <span class="break">${escape(activity.combinedInputSha256)}</span>. <a href="https://github.com/Drjackxiaoyuchen/Symphony-AI/blob/main/docs/methods/meal-activity-v1.md">Method, source references and validation</a>.</p>`;
}
export function mealResponseHtml(report: Report) {
  const ready = report.events.filter((e) => e.status === "ready"),
    selected = report.events.find(
      (e) => e.meal.id === report.context.selectedMealId,
    );
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Symphony AI · Glucose & meal responses</title><style>body{margin:0;background:#F9F5EE;color:#2D2A26;font:14px/1.55 system-ui,sans-serif}main{max-width:1000px;margin:36px auto;padding:28px;background:white;border:1px solid #E8E0D4;border-radius:18px}h1,h2,h3{font-family:Georgia,serif;font-weight:500}h1{font-size:34px;line-height:1.2}h2{margin-top:32px}.muted{color:#716C66}.eyebrow{color:#7D5E47;letter-spacing:.12em;font-size:11px;text-transform:uppercase}.notice{padding:14px;border:1px solid #E8E0D4;background:#F9F5EE;border-radius:12px}.stats{display:flex;flex-wrap:wrap;gap:12px}.stat{flex:1;padding:16px;border:1px solid #E8E0D4;border-radius:12px;min-width:140px}.stat strong{font:28px Georgia,serif;display:block;color:#7D5E47}.table-wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:12px}th,td{padding:10px;text-align:left;vertical-align:top;border-bottom:1px solid #E8E0D4}th{background:#F9F5EE;font-weight:500}svg{width:100%;max-height:340px}.break{overflow-wrap:anywhere}footer{font-size:11px;color:#716C66;margin-top:30px}a{color:#7D5E47}@media print{body{background:white}main{margin:0;border:0;padding:10px;max-width:none}tr{break-inside:avoid}table{font-size:10px}th,td{padding:6px}button{display:none}}</style></head><body><main>
 <p class="eyebrow">Symphony AI / Analysis report</p><h1>Glucose & meal responses</h1><p class="notice">${report.context.origin === "demonstration" ? "<strong>SIMULATED EXAMPLE — invented meals and glucose curves.</strong> These differences do not predict your response." : "Personal imported records. Descriptive CGM associations, not a clinical interpretation or isolated food effect."}</p>
 <p class="muted">Prepared ${escape(report.generatedAt)} · ${escape(report.context.timeZone)} · date filter: ${escape(report.context.filters.date)} · status: ${escape(report.context.filters.status)} · search: ${escape(report.context.filters.search || "none")}</p>
 <div class="stats"><div class="stat"><strong>${report.events.length}</strong>Meals in scope</div><div class="stat"><strong>${ready.length}</strong>Response-ready</div><div class="stat"><strong>${report.events.filter((e) => e.meal.status === "eaten" && e.status !== "ready").length}</strong>Need review</div><div class="stat"><strong>${report.groups.filter((g) => g.n >= 2).length}</strong>Repeated recipes</div></div>
 ${selected ? `<h2>Selected meal: ${escape(selected.meal.name)}</h2><p class="muted">${escape(selected.meal.at)} · ${escape(selected.status)} · baseline median ${fmt(selected.baseline, 2)} mmol/L</p>${reportSvg(report)}<p>Positive 2h iAUC: <strong>${fmt(selected.metrics?.iAuc)} mmol·min/L</strong> · peak rise: ${fmt(selected.metrics?.peakRise, 2)} mmol/L · earliest peak: ${fmt(selected.metrics?.timeToPeak, 0)} min · 2h change: ${fmt(selected.metrics?.delta120, 2)} mmol/L.</p><p class="muted">${escape(selected.reason)}</p>` : ""}
 ${pairHtml(report)}
 ${activityHtml(report)}
 ${insightsHtml(report)}
 <h2>Repeat comparisons</h2><p class="muted">Exact declared recipe/portion matches. Ranges and quartiles describe these occasions; they are not confidence intervals or food rankings.</p><div class="table-wrap"><table><thead><tr><th>Recipe</th><th>Eligible repeats / days</th><th>Recorded carbs</th><th>Median iAUC</th><th>Observed range</th><th>25–75%</th></tr></thead><tbody>${report.groups.map((g) => `<tr><td>${escape(g.name)}</td><td>${g.n} / ${g.days}</td><td>${fmt(g.carbs, 0)} g</td><td>${fmt(g.median)} mmol·min/L</td><td>${g.n >= 2 ? `${fmt(g.min)}–${fmt(g.max)}` : "Single record"}</td><td>${g.n >= 3 ? `${fmt(g.q1)}–${fmt(g.q3)}` : "Insufficient repeats"}</td></tr>`).join("")}</tbody></table></div>
 <h2>All meals in scope</h2><div class="table-wrap"><table><thead><tr><th>Meal / UTC instant</th><th>Status / reason</th><th>iAUC (mmol·min/L)</th><th>Peak rise (mmol/L)</th><th>Peak time (min)</th><th>Support</th></tr></thead><tbody>${report.events.map((e) => `<tr><td>${escape(e.meal.name)}<br><span class="muted">${escape(e.meal.at)}</span></td><td>${escape(e.status)}<br><span class="muted">${escape(e.reason)}</span></td><td>${fmt(e.metrics?.iAuc)}</td><td>${fmt(e.metrics?.peakRise, 2)}</td><td>${fmt(e.metrics?.timeToPeak, 0)}</td><td>${fmt(e.coverage, 0)}%</td></tr>`).join("")}</tbody></table></div>
 <h2>Method & limitations</h2><p>Positive area of the piecewise-linear 0–120 min curve above the observed pre-meal median (−30 to &lt;0 min), split exactly at baseline crossings. Full window support with adjacent sample gaps ≤15 min is required. Baseline samples and intake-separation gates are described in the analysis JSON. No long-gap repair, forecasting or glycaemic-index calculation.</p><ul>${report.limitations.map((l) => `<li>${escape(l)}</li>`).join("")}</ul><p class="muted">Source: ${escape(report.source.sourceFile || "Saved CGM")} · normalized values in mmol/L. Source projection hash: <span class="break">${escape(report.inputSha256)}</span>. The JSON export includes full inputs for reproduction; this readable report follows the recorded filters.</p><footer>Method ${escape(report.method)} · ${escape(report.format)}<br>References: <a href="https://doi.org/10.1079/NRR2005100">Brouns et al., positive-area methodology</a>; <a href="https://github.com/irinagain/iglu/tree/f4151a786cbd2ad67e06bee21e7177301a87dc11">iglu source</a>; <a href="https://arxiv.org/abs/2604.13141v1">Tozzi preprint (baseline sensitivity; findings not reproduced)</a>.</footer>
 </main></body></html>`;
}
