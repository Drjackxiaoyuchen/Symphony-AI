# Symphony AI

**Your health signals, together.**

Symphony AI is a local personal health workspace for glucose, laboratory results, genomic calls, nutrition, activity and family context. It combines an exploratory demo with reviewed imports and source-linked methods.

Personal measurements and illustrative results have distinct labels. The daily-record modules work with saved personal data. Remaining research sections are labeled demonstrations; their scores, risk estimates and recommendations are not validated personal results.

## Glucose, food and recorded activity — 2026-12-24

**Glucose & Diet** now places completed activity intervals on the selected glucose curve. Inspect the activity timeline, unique logged minutes by meal phase and each occasion's activity alongside a same-recipe comparison. Filter meal records by logged post-meal activity or unknown activity context.

![Recorded activity alongside the selected meal — proposed UI, invented example](docs/screenshots/symphony-meal-activity-desktop-2026-12-24.png)

In **My records → Log activity here**, enter an activity start relative to the selected meal, duration and completed/planned status. The session saves to the existing **Fitness** log and survives reload; planned sessions remain separate. Activity CSV, meal CSV, readable HTML and full-input JSON preserve the inputs and context. Overlapping sessions count once. Missing logs remain unknown; zero logged overlap does not establish inactivity, and this contextual view estimates no exercise effect.

[Methods, primary sources and validation](docs/methods/meal-activity-v1.md) · [linked curve](docs/screenshots/symphony-meal-activity-curve-2026-12-24.png) · [phone preview](docs/screenshots/symphony-meal-activity-mobile-2026-12-24.png) · [invented readable report](docs/examples/meal-activity-synthetic.html). Independent rational arithmetic reproduces 85 interval cases; original glucose estimands remain unchanged. UI remains a proposal for your review.

## Glucose × food: a connected analysis workspace — 2026-12-23

Open **Glucose & Diet → Food overview**. Select a recipe or a point on the nutrient/response atlas to inspect its own curve, recorded nutrients and repeated-meal context. Switch carbohydrate/protein/fat and positive area/peak rise. My records, simulated examples and public research records stay separate.

![Symphony AI glucose and food workspace — proposed UI, simulated example](docs/screenshots/symphony-food-overview-2026-12-23.png)

**Response anatomy** splits positive area into the first and second hour and recomputes the selected meal at **−15, −5, 0, +5 and +15 minutes**, exposing held/missing/overlap outcomes. This works on personal/example inputs and the public study browser. Export a readable HTML report, scoped meal CSV, timing-case CSV or full-input JSON. These are descriptive sensitivity cases, not confidence bounds, food health scores, true meal-time estimates or sensor-lag corrections.

[Methods, sources and validation](docs/methods/meal-insights-v1.md) · [mobile preview](docs/screenshots/symphony-food-mobile-2026-12-23.png) · [analysis detail](docs/screenshots/symphony-food-insights-2026-12-23.png) · [readable simulated report](docs/examples/meal-insights-synthetic.html).

Independent rational arithmetic checks **105 synthetic + 120 public-projection timing outcomes**, including eligible phase areas. Clinical efficacy and causal nutrition effects are not established. Existing public data attribution/clock limits remain intact. This incremental UI is published for your review; visual acceptance is not presumed.

## Review historical conditions and read the evidence report — 2026-12-22

**Genome Tracker → Try historical condition IDs** now takes an old MedGen query through official replacement review to a condition-specific source result, keeping the original ID intact. For the public RAB18 example, **CN078925 → C3280203** leads to the exact RCV source assertion only after review. Batch filters show remaining reviews and unresolved queries; the main classification appears first, with applied history expandable below it.

![Reviewed historical-condition result — public QA query, proposed Symphony AI UI](docs/screenshots/symphony-condition-matched-desktop-2026-12-22.jpg)

Open **Read the complete evidence report** to inspect every row, or export readable HTML, CSV and complete-source JSON. Discontinued, ambiguous and later-only identifiers stay unassigned. [Methods and official sources](docs/methods/clinvar-condition-history-v1.md) · [review screen](docs/screenshots/symphony-condition-review-desktop-2026-12-22.jpg) · [mobile preview](docs/screenshots/symphony-condition-matched-mobile-2026-12-22.jpg) · [public query CSV](docs/examples/clinvar-historical-conditions-public.csv) · [readable report example](docs/examples/clinvar-historical-evidence-public.html).

Independent source checks agree for **40,229 recorded old identifiers** and **132 allele/condition queries**; **333 tests**, typecheck and production build pass. This expands historical-condition input handling, **not the 175-SNV allele footprint or RCV/VCV accession reconciliation**. Public QA queries are not patient findings; source classification is not clinical validation or personal risk. UI acceptance remains yours, and native file selection/save/open remains unverified.

## Match variants to condition-specific ClinVar evidence — 2026-12-22

**Genome Tracker** now has a working source-analysis workflow: paste query CSV → match explicit build/REF/ALT → choose an exact condition → inspect source classification/review → export CSV or reproducible JSON. Public examples demonstrate a matched condition, a conflicting source and an intentionally wrong REF. The saved manual notebook remains separate.

![ClinVar source workbench — public source queries, proposed UI](docs/screenshots/symphony-clinvar-desktop-2026-12-22.jpg)

This first increment uses a pinned **bounded official release subset: 175 SNVs / 193 RCV condition records**. It is **not full/latest ClinVar or genome-wide coverage**; an uncovered query never means benign. All 380 independent raw-XML query cases agree, including 200 unresolved contexts. [Methods, primary sources and limits](docs/methods/clinvar-annotation-v1.md) · [phone view](docs/screenshots/symphony-clinvar-mobile-2026-12-22.jpg) · [public query CSV](docs/examples/clinvar-source-queries-public.csv). No patient carriage, clinical risk or diagnosis is inferred. UI acceptance remains yours; native file selection/save/open checks are not claimed.

## Browse the public CGM / food study — 2026-12-21

**Glucose & Diet → Public study** now lets you switch between all 16 numbered BIG IDEAs records, inspect each participant's own meal curves, filter ready/held outcomes and export a selected-person report. The compact workspace keeps the same copper/ivory style and puts the participant, response and original food fields together.

![Public study browser — observed public data, UI proposed for review](docs/screenshots/symphony-study-browser-overview-2026-12-21.jpg)

Fifteen assessable food logs yield **706 occasions: 245 ready, 461 held**. Headerless 003 stays explicitly unassessed; all-held 015 has a useful empty state. All 706 outcomes and eight outputs for every eligible occasion agree with independent Python/Fractions. No participant curves/areas are pooled and no causal food effect is claimed. [Methods and sources](docs/methods/public-study-browser-v1.md) · [response chart](docs/screenshots/symphony-study-browser-desktop-2026-12-21.jpg) · [mobile preview](docs/screenshots/symphony-study-browser-mobile-2026-12-21.jpg) · [reproducible JSON example](docs/validation/public-study-browser-example-016.json).

Contains information from [BIG IDEAs v1.1.3](https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/), available under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Source clock offsets are unverified. **UI acceptance remains yours.** This is public-data numerical validation, not clinical validation. The earlier fixed-record entry below is a dated history; the new browser supersedes its fixed participant scope.

## Explore a real public CGM / food-log record — 2026-12-20

**Glucose & Diet → Public study** now opens a real, attributed BIG IDEAs v1.1.3 research record, separate from your saved records and the simulated workspace. Choose among 44 logged occasions, inspect observed curves, switch absolute/relative scales, review ready/held outcomes and original food fields, then export scoped CSV or a complete-input study JSON. Missing nutrients stay missing; reported portions are not converted into invented food weights.

![Public study response — observed source record, proposed Symphony AI UI](docs/screenshots/symphony-public-study-desktop-2026-12-20.jpg)

The fixed participant has 2,561 valid CGM readings: 18 occasions meet the existing analysis rules and 26 are held for nearby intake. All 44 outcomes agree with independent Python/Fractions calculations. [Source, method and limits](docs/methods/public-meal-study-v1.md) · [mobile curve](docs/screenshots/symphony-public-study-mobile-curve-2026-12-20.jpg) · [reproducible example JSON](docs/validation/public-meal-study-example-2026-12-20.json). Contains information from [BIG IDEAs](https://physionet.org/content/big-ideas-glycemic-wearable/1.1.3/), available under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). This is one-record numerical validation, not a clinical/cohort result or food-effect finding. Source clock labels do not establish true UTC offsets. 316 tests, typecheck/build pass; native download saving remains unverified and UI acceptance remains yours.

## Compare two meal occasions — 2026-12-18

**Inspect two matching meal records directly.** In Glucose & Diet, select a response-ready meal and choose **Compare another occasion**. Solid/dashed curves share a meal-relative axis; each relative curve removes its own baseline. A six-quantity table separates baseline shifts, exposure, peak and timing differences. The comparison is retained in report preview, HTML, JSON and selected-row CSV fields. Only eligible records with the same declared recipe/portion inside the current filters can be compared.

![Two occasion comparison — invented data, proposed Symphony AI UI](docs/screenshots/symphony-meal-pair-desktop-2026-12-18.jpg)

[Mobile preview](docs/screenshots/symphony-meal-pair-mobile-2026-12-18.jpg) · [Readable paired example](docs/examples/meal-pair-report-synthetic.html) · [Methods, primary sources and validation](docs/methods/meal-pair-v1.md). The invented example shows 108.02 versus 156.02 mmol·min/L, difference −48.00, without interpreting this as an improvement or food effect. 311 tests, typecheck and build pass; actual desktop/mobile and standalone-report rendering inspected. Native download saving remains unverified; UI acceptance remains yours.

## Glucose & food analysis workbench — 2026-12-17

**A complete analysis workflow is now available in Glucose & Diet:** choose a meal, inspect its event-aligned curve, measure two-hour positive area/peak rise/peak time, compare repeated declared recipes, then preview or export the analysis report. The same copper/ivory scheme now puts findings and charts first, with technical details behind an expandable panel.

- **Try it:** run `npm ci` and `npm run dev`, open `/glucose` and choose **Example workspace**. A paired in-memory example demonstrates nine eligible responses, three held cases and repeat variability. These food differences are invented, never personal predictions.
- **Use your records:** import a CGM export through preview/save, log dated meals in Diet & Nutrition, then choose **My records**. Date/search/status filters, phone meal selection, raw/relative curves and repeat context work together. Examples never fill missing personal inputs.
- **Take the results:** scoped CSV, a full-input reproducible JSON, a self-contained HTML report and a printable in-app preview. See the [complete readable example report](docs/examples/meal-response-report-synthetic.html), [mobile preview](docs/screenshots/symphony-meal-workbench-mobile-2026-12-17.jpg) and [report preview](docs/screenshots/symphony-meal-workbench-report-2026-12-17.jpg).

[Scientific method, sources and limits](docs/methods/meal-response-v1.md): exact positive-area crossing triangles, per-meal baseline sensitivity, bounded interpolation/missingness and explicit intake-overlap holds. Repeat ranges are descriptive, not confidence intervals or causal food rankings. 305 tests, an independent exact-rational oracle including the published numerical example and 60 irregular windows, typecheck and production build pass. Desktop/mobile interactions use production code. Native download retrieval is disclosed separately; serializers alone do not establish file saving. **UI acceptance remains yours.**

## Genome reference prerequisite — 2026-12-17

**Genome Tracker now checks saved SNV reference alleles against a versioned FASTA window.** Choose an assembly, paste one forward RefSeq window, and inspect matches, mismatches and explicitly unassessed snapshots. Mobile cards keep both bases and the reason visible; the copper/ivory scheme is retained as a proposal for your acceptance.

![Genome reference check — invented transcriptions and public reference sequence](docs/screenshots/symphony-genome-reference-desktop-2026-12-17.jpg)

All 291 tests, typecheck and production build pass. Independent Python source indexing supplies 84 equality cases; 50 primary chromosome accession/length mappings are checked against pinned NCBI reports. See [method, sources and validation limits](docs/methods/genome-reference-v1.md) and [mobile results](docs/screenshots/symphony-genome-reference-mobile-2026-12-17.jpg). This checks equality with supplied bases, **not source authenticity, personal carriage or ClinVar classification**. Results are page-local; native export file saving remains unverified. The pinned condition-specific ClinVar release adapter remains queued after the glucose/food milestone.

## Glucose viewing-clock revision — 2026-12-16

**Glucose now keeps dates, chart labels, meal markers and coverage on one applied viewing clock.** Choose a timezone, inspect repeated-hour offsets, and export a day with its UTC/local/source context. Numbered meal markers link to full dated cards. The existing visual scheme is retained, with refinements to mobile tooltips, date controls and navigation anchors.

![Symphony AI Glucose clock — proposed UI with invented records](docs/screenshots/symphony-glucose-view-desktop-2026-12-16.jpg)

All 281 tests, typecheck and production build pass; 16 fresh Python zone/device cases agree. Production import/meal restore and viewing interactions were inspected, including desktop/mobile layouts. See [method, references and validation scope](docs/methods/glucose-view-v1.md) and [mobile preview](docs/screenshots/symphony-glucose-view-mobile-2026-12-16.jpg). Choices apply to this Glucose visit; saved instants and full-record duration statistics remain unchanged. **UI acceptance remains with the user. Native file saving/opening remains unverified: the browser canceled the new CSV attempt, and PR #12's original JSON gate is still pending.**

## Report-calendar revision — 2026-12-15

**Reports now lets you choose the CGM calendar timezone.** Apply a named zone, preview hourly sample groups and preserve the choice in JSON/hourly CSV. Calendar dates and hourly memberships change; saved instants and duration-weighted mean/TIR stay fixed. Invalid or pending edits hold export buttons. The existing visual scheme is retained, with a full-width mobile field and a scrollable sample table.

![Symphony AI report calendar — proposed UI with invented readings](docs/screenshots/symphony-report-zone-desktop-2026-12-15.jpg)

Open **Reports & Export → Choose the report timezone**. See [methods, references and limits](docs/methods/cgm-report-zone-v1.md), [independent Python references](docs/validation/cgm-report-zone-reference-2026-12-15.json) and [mobile preview](docs/screenshots/symphony-report-zone-mobile-2026-12-15.jpg). All 272 tests, typecheck and production build pass. This choice applies to the current Reports visit; other workspace calendars retain their existing behavior. **UI acceptance and PR #12's native file-save/open check remain pending.**

## Source-clock revision — 2026-12-14

**CGM import now lets you review the source clock.** Declare an optional source timezone, exclude repeated clock times by default, or explicitly choose an earlier/later occurrence with source evidence. Paste a CSV, preview the interpreted UTC readings, then save. Reports preserves the declared zone/policy separately from the display zone and exposes rejected rows and hypothetical comparisons. The existing copper/ivory scheme is retained.

![Symphony AI source review — proposed UI with invented readings](docs/screenshots/symphony-source-clock-report-desktop-2026-12-14.jpg)

Open **Import Data → Review the source clock → Paste a CGM CSV export**. See [methods, references and limits](docs/methods/cgm-source-zone-v1.md), [independent Python reference outcomes](docs/validation/cgm-source-zone-reference-2026-12-14.json) and [mobile source controls](docs/screenshots/symphony-source-clock-mobile-2026-12-14.jpg). All 264 tests, typecheck and production build pass; 210 policy outcomes agree with independent Python/ZoneInfo. This records a source assumption, not clock verification. Existing stored readings remain unchanged. **UI acceptance remains with the user; PR #12's native file-save/open gate remains pending.**

## Patient-namespace revision — 2026-12-01

**Person notebooks now explain cross-import Patient identity compatibility.** A source preview compares the complete incoming URI with saved structured sources, showing the declared service base and logical ID. Reused short IDs across bases, different local IDs and distinct opaque identifiers remain held. Valid parsed reports can be inspected while held, and a local identity-only JSON audit preserves the method, exact comparison inputs and their SHA-256 fingerprint.

![Patient namespace review — proposed Symphony AI UI with invented source data](docs/screenshots/symphony-patient-namespaces-2026-12-01.jpg)

Open **Medical Records → Open person notebooks → Review a source report**. The same namespace guard applies to source copies. Full source, duplicate, attribution and snapshot gates still apply. See [method and references](docs/methods/patient-namespaces-v1.md), [validation evidence](docs/validation/patient-namespaces-2026-12-01.json) and [mobile preview](docs/screenshots/symphony-patient-namespaces-mobile-2026-12-01.jpg). This is literal source-URI comparison; no patient matching, URI normalization or accepted alias is inferred. **UI acceptance remains with the user.**

## Reviewed-copy revision — 2026-11-29

**Existing medical source records can now be explicitly copied into a person's notebook.** A current attribution to the selected person is required. Inspect the original source, notebook owner and copy basis, then acknowledge before saving. Sources and attributions remain unchanged in their original register; the notebook retains the exact source projection and a separate review receipt.

![Reviewed source copy — proposed Symphony AI UI using invented source data](docs/screenshots/symphony-record-copy-2026-11-29.jpg)

Open **Medical Records → Open person notebooks → Copy a reviewed source**. Use the existing source register to review attribution first. Copy history survives notebook removal/undo, v2 backups preserve all receipts, and v1 backups remain readable. See [method, research and limitations](docs/methods/record-copy-v1.md), [validation evidence](docs/validation/record-copy-2026-11-29.json) and [mobile preview](docs/screenshots/symphony-record-copy-mobile-2026-11-29.jpg). Copies are frozen historical snapshots, not automatic synchronization, verified patient matches or clinical validation. **UI acceptance remains with the user.**

## Person-notebook revision — 2026-11-28

**Medical Records now has a separate source notebook for each selected Family Hub person.** Review the owner, preview a supported FHIR Bundle, then save its source values and reference audit only in that notebook. Identity changes hold writes/ordinary exports for re-review. JSON backup restoration rejects a different owner or identity and replaces only the selected notebook. Existing source-register records are preserved.

![Person notebook — proposed Symphony AI UI using invented source data](docs/screenshots/symphony-person-medical-2026-11-28.jpg)

Open **Medical Records → Open person notebooks**. In a disposable workspace, restore [the synthetic Family Hub profiles](docs/examples/family-profiles-synthetic.json) through its reviewed backup flow, choose a person, enter your review basis, then preview [the invented FHIR report](docs/examples/medical-report-synthetic.fhir.json). See [method, references and limits](docs/methods/person-medical-v1.md), [validation evidence](docs/validation/person-medical-2026-11-28.json) and [mobile preview](docs/screenshots/symphony-person-medical-mobile-2026-11-28.jpg). Notebooks are local, unencrypted dataset scopes, not accounts or verified patient matches. Multiple source Patient identities in one notebook and automatic legacy migration are not supported. **UI acceptance remains with the user.**

## Reference-audit revision — 2026-11-26

**Medical Records now audits the identity of imported links.** Relative references resolve against the referring resource's server base; a matching short ID on another server cannot satisfy the link. Missing targets, contradictory types and unsupported references block the import. A local pasted-Bundle preview shows each original reference, source context and resolved target before acknowledgement and save. JSON/CSV exports retain the audit and method.

![Reference audit — proposed Symphony AI UI using synthetic source data](docs/screenshots/symphony-fhir-reference-audit-2026-11-26.jpg)

See [method, sources and validation](docs/methods/fhir-references-v1.md) and [mobile preview](docs/screenshots/symphony-fhir-reference-audit-mobile-2026-11-26.jpg). In a disposable local workspace, use **Medical Records → Paste a FHIR Bundle** with [the synthetic example](docs/examples/medical-report-synthetic.fhir.json). Legacy saved records retain their facts and attribution fingerprints and show when an audit was not captured. This is an offline supported subset; clinical identity verification and broader multi-person source storage remain outside this change. **UI acceptance remains with the user.**

## Attribution revision — 2026-11-25

**Medical Records now supports reviewed attribution to a Family Hub person.** Choose a source and person, inspect both contexts, enter the evidence you checked, then preview and confirm. A separate ledger retains the review basis, time and source/person fingerprints. Changed or missing sources/profiles hold the link for re-review. Person-specific JSON includes current links only; all attributed source records are withheld from the default personal report, including stale links. The original source records are retained.

![Reviewed attribution — proposed UI with invented source records](docs/screenshots/symphony-record-ownership-2026-11-25.jpg)

See [method, references and reference cases](docs/methods/record-ownership-v1.md), [desktop/mobile validation evidence](docs/validation/record-ownership-2026-11-25.json) and [mobile preview](docs/screenshots/symphony-record-ownership-mobile-2026-11-25.jpg). Use **Family Hub** to create people, then **Medical Records → Review who a record belongs to**. Attribution backup/restore is separate from the all-record source backup; restoring source records does not recreate attribution. Backups can also be pasted locally: expand **Paste JSON backup**, preview, then explicitly replace. Invalid input cannot replace records; editing or cancelling clears the preview. This is manual source attribution, not authenticated patient matching or access control. **UI acceptance remains with the user.**

## Family Hub revision — 2026-11-23

**Family Hub now works with separate people and source histories.** Add/edit aliases and reported parent/caregiver links; record reported-present, explicitly-denied and unknown findings with their sources. Relationship references, directed cycles, entered year context and draft ownership are validated. Mixed historical assertions stay visible for review. Remove/undo, person-specific CSV/JSON and reviewed whole-workspace backups are available.

![Family Hub — proposed UI with invented people and source records](docs/screenshots/symphony-family-profiles-2026-11-23.jpg)

See [method, reference cases and boundaries](docs/methods/family-history-v1.md), [synthetic backup](docs/examples/family-profiles-synthetic.json) and [mobile preview](docs/screenshots/symphony-family-profiles-mobile-2026-11-23.jpg). In a disposable local workspace, use **Family Hub → Import JSON backup**, review, then restore. A whole-workspace restore replaces the existing Family Hub data. Existing personal imports remain unassigned and are not copied to relatives. The main personal report includes Family Hub counts only; selected-person exports are separate. No genetic relatedness, inheritance or disease risk is inferred. **UI acceptance remains with the user.**

## Medicine Checker revision — 2026-11-22

**Medicine Checker now works with your own source plan.** Add/edit product strengths and multi-ingredient labels, keep original instructions, distinguish fixed daily, as-needed and unresolved schedules, and review dated ingredient quantities with source-level arithmetic. Unknown strengths/start dates remain explicit; repeated exact labels are inspection flags. CSV/JSON backups and the personal report retain provenance. The previous illustrative drug/genome advice has been removed from this section.

![Medicine Checker — proposed UI using invented synthetic records](docs/screenshots/symphony-medication-plan-2026-11-22.jpg)

See [method, scientific limits and references](docs/methods/medication-plan-v1.md), [synthetic source-plan backup](docs/examples/medications-synthetic.json) and [mobile preview](docs/screenshots/symphony-medication-plan-mobile-2026-11-22.jpg). In a disposable local workspace, use **Medicine Checker → Import JSON backup**, review the invented records, restore, then select **2026-11-22** for the reference review. Restoration replaces this module's existing ledger. This is a source-plan calculation, not confirmed intake, an interaction checker or prescribing advice. **UI acceptance remains with the user.**

## Genome Tracker revision — 2026-11-21

**Genome Tracker is now a working evidence register.** Add condition-specific germline SNV source snapshots, keep version history, inspect changes and saved discrepancies, search/filter, remove/undo and export CSV or reviewed JSON backups. Exact assembly, forward alleles, condition and source accession stay separate. Classification text is transcribed from the source; no clinical prediction or personal genotype match is made.

![Genome Tracker — proposed UI using synthetic evidence](docs/screenshots/symphony-genome-evidence-2026-11-21.jpg)

See [method, references and validation scope](docs/methods/genome-evidence-v1.md), [synthetic backup](docs/examples/genome-evidence-synthetic.json) and [mobile preview](docs/screenshots/symphony-genome-evidence-mobile-2026-11-21.jpg). To inspect the example in a disposable local workspace, use **Genome Tracker → Import JSON backup**, review the six invented snapshots, then restore. Backup restoration replaces that module's current ledger. No examples are saved automatically. **UI acceptance remains with the user.**

## Medical Records revision — 2026-11-20

**Medical Records now works with your own records.** Add/edit source metadata, search a personal timeline, check source fields, remove/undo, export an index CSV, and review JSON backups. A local single-report FHIR R4 subset import preserves linked numeric/absent observations, units, statuses, dates and source SHA-256. Patient mismatches, duplicate/missing references and unsupported structures block import. There is no OCR, clinical classification or source-file vault.

![Medical Records — proposed UI using synthetic records](docs/screenshots/symphony-medical-records-2026-11-20.jpg)

See [methods, references and supported limits](docs/methods/medical-records-v1.md), [synthetic FHIR example](docs/examples/medical-report-synthetic.fhir.json) and [the unchanged visual baseline](docs/design-system.md). Import the example on **Medical Records → Preview FHIR report**, inspect the fields, then confirm before saving. **UI acceptance remains with the user.**

The previous glucose revision remains available: [coverage audit and sensitivity method](docs/methods/cgm-quality-v1.md), [synthetic CGM example](docs/examples/cgm-quality-synthetic.csv).

## Run locally

```bash
git clone https://github.com/Drjackxiaoyuchen/Symphony-AI.git
cd Symphony-AI
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Node.js 20 or newer is recommended. Files are parsed in the browser; no account or external AI service is required.

## What works with your data

| Section          | Current behavior                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Import Data      | Preview CGM, raw genotype and laboratory files; review notes before replacing the saved dataset                                                                                |
| Glucose & Diet   | Date-selectable trace, duration-weighted metrics, hourly coverage audit, missing-time TIR bounds, calendar completeness and exploratory hourly bands                           |
| Blood Work       | CSV import, searchable marker/unit/lab series, source reference intervals and dated histories                                                                                  |
| Genomics         | Display uploaded calls that match a small 22-record rsID panel; keep the original demo explorer visibly separate                                                               |
| Supplements      | Saved products and ingredients, declared label amounts, planned daily totals, overlap review, pause/resume and portable backups                                                |
| Diet & Nutrition | Dated meals, gram-based portions, label/database nutrient sources, planned/eaten separation and observed CGM context                                                           |
| Fitness          | Planned/completed sessions, editable sets, normalized external-load volume and dated activity summaries                                                                        |
| Dashboard        | Personal daily records and imported measurements with their own windows; no fixed health score                                                                                 |
| Reports & Export | Personal JSON report, normalized CGM/lab/matched-call CSVs, hourly profile CSV and printable summary                                                                           |
| Research Library | Searchable methods, public references and next improvements for all 18 original sections                                                                                       |
| Family Hub       | Separate person-owned source histories, typed relationship links, graph/date/ownership validation, mixed-assertion review, scoped CSV/JSON and whole backups                   |
| Medicine Checker | Source medication plans, daily/PRN quantity review, repeated-label inspection, source arithmetic, edit/remove/undo, CSV/JSON and reports                                       |
| Genome Tracker   | Manual germline SNV source snapshots, condition-specific version histories, discrepancy flags, search, remove/undo, CSV/JSON and report provenance                             |
| Medical Records  | Source register and separate person notebooks, reviewed FHIR subset and attribution, source observations/audit, owner-bound backups, identity-change gates and scoped exports |
| Other sections   | Labeled, fixed illustrative data; personal uploads do not generate their scores, recommendations or family profiles                                                            |

The interface, metadata and exported reports use **Symphony AI**. The sidebar includes section search and mobile navigation.

## Import formats

Use **Import Data** in the sidebar. Choose a file, inspect the preview and quality notes, then select **Save reviewed data**. Replacements affect only the corresponding dataset type. Example CSV downloads are available in the app and in [docs/examples](docs/examples).

### Continuous glucose

CSV / TSV / semicolon-delimited files, or the first worksheet of an Excel workbook:

```csv
timestamp,glucose_mmol_l
2026-11-15T08:00:00+08:00,5.2
2026-11-15T08:05:00+08:00,5.4
```

Use an unambiguous `YYYY-MM-DD HH:mm` or ISO 8601 timestamp. Offset-free timestamps use the device time zone. Explicit offsets identify instants, which are displayed in the device time zone. Ambiguous dates such as `04/05/2026` require normalization before import.

`glucose_mg_dl` is also supported. A generic `glucose` / `value` column needs an explicit unit selection. Units are never inferred from the values. Timestamp and glucose columns can be reordered; recognized timestamp names include `timestamp`, `datetime` and `device timestamp`. Provider-specific exports may need column/date cleanup. Glucose values outside 1–40 mmol/L or equivalent and invalid rows are excluded with a count. Duplicate timestamps keep the last row. Excel parsing is bundled locally, with no runtime CDN script.

Statistics use all valid imported readings. Each reading is held for at most one inferred sensor interval, leaving longer gaps missing. Coverage is observed duration divided by the elapsed upload window, including one final interval. The interval is the median positive gap of at most 20 minutes, or a 5-minute fallback when unavailable. This estimate cannot distinguish every missing-sampling pattern from a sensor's true cadence. CV uses duration-weighted population SD divided by the mean.

The default reporting range is 3.9–10.0 mmol/L, following a common diabetes convention, without assigning a universal personal target. GMI is withheld until at least 14 elapsed days and 70% estimated coverage. It is a CGM-derived estimate, not a laboratory HbA1c. Hourly bands are unweighted sample percentiles without interpolation; they are exploratory and are not validated as an equivalent to a clinical AGP report. Personal traces do not include demo meal overlays or inferred food/genome advice.

The day/hour audit splits the same capped observation support across local calendar boundaries. Whole missing days remain visible, repeated/skipped daylight-saving hours use their true duration, and incomplete first/last days have distinct calendar-day and upload-window denominators. The exact IANA time zone, method, durations and null values travel with the hourly CSV and report JSON. Detail is capped at the latest 366 calendar days and disclosed; summary bounds always use the full upload. Missing-duration bounds quantify full-window TIR if all unobserved time were outside or inside range. They are identification bounds conditional on the support model, not confidence intervals or a correction for informative missingness. See the [full derivation and validation scope](docs/methods/cgm-quality-v1.md).

### Laboratory results

```csv
marker,value,unit,collected_at,reference_low,reference_high,category,lab,loinc
HbA1c,5.4,%,2026-10-15,4,5.6,Metabolic,Example Lab,4548-4
HbA1c,5.2,%,2026-11-15,4,5.6,Metabolic,Example Lab,4548-4
```

Required: `marker`, `value`, `unit`, `collected_at` (YYYY-MM-DD). Other columns are optional. Numeric zero is retained. Missing reference limits remain missing; one-sided intervals are supported. Invalid rows block saving until corrected. Duplicate marker/unit/date/lab rows keep the last row and are disclosed in the preview.

Marker names, units, laboratory names and intervals come from the file. Trend series use the marker name (case-insensitive), **exact unit and laboratory**. No automatic analyte harmonization or unit conversion is applied. A reference-range flag is descriptive, not a diagnosis or overall-health score. PDF/image extraction remains future work.

### Genome calls

Unzipped 23andMe-style text (`rsid chromosome position genotype`) or AncestryDNA-style text with two allele columns. Only A/C/G/T calls are retained; no-calls are excluded. Only matches to the 22-record panel are saved, rather than the entire raw genome.

This is rsID matching, without build/strand harmonization, phasing or clinical interpretation. It does not calculate PRS, pharmacogene diplotypes, supplement needs or offspring disease risk. Imported calls are shown above the separate demo genomics explorer.

## Working daily records

Supplements, Diet & Nutrition and Fitness start empty and save your records locally. Each module supports editing, removal with undo, CSV output and a versioned JSON backup. Importing a backup validates its module, values, URLs and record IDs, then shows its contents for review before replacing records. Invalid stored data blocks ordinary edits and remains available as a raw backup; a reviewed valid backup can repair the ledger. Storage failures are shown without silently reporting a successful save.

- **Supplements:** enter product label amounts per serving and planned servings per day. Only active products contribute. Compatible mass units are normalized; active vitamin D alone uses the NIH conversion of 40 IU = 1 mcg. Other IU, DFE and RAE units are not converted to generic mass units. Compound/unspecified amounts remain separate by product. Overlap means the same entered ingredient occurs in multiple products, not a diagnosis of excess or an interaction check. No recommended dose is assigned.
- **Meals:** enter each food's grams, weighed/estimated portion basis, per-100g nutrients and source. Energy and macros scale by grams / 100. Unknown fiber stays null. Planned meals do not enter logged intake totals. There is no automatic photo recognition, food-database connection or volume-to-mass assumption.
- **Fitness:** record session time, duration, status and sets. Only completed sessions enter activity totals. External-load volume is repetitions × load in kg (1 lb = 0.45359237 kg); bodyweight mass is not inferred. Days without logs are missing. There is no calorie-burn or recovery score.
- **Dashboard:** combine the above with imported CGM, labs and genotype calls. The daily date selector applies to logged intake/training; CGM retains its full-upload window. No composite health score is generated.

The new Glucose & Diet workbench uses the [fixed two-hour meal-response v1 method](docs/methods/meal-response-v1.md) described above. The older default personal report v2 retains a separate exploratory meal-context summary for compatibility: a numeric summary requires at least two pre-meal readings spanning five minutes (latest within 15 minutes), at least four post-meal readings starting within 15 minutes and reaching 105 minutes, at least 80% observed coverage over two hours, and no overlapping logged meal from −30 to +120 minutes. Baseline is the pre-meal sample mean, peak is the maximum observed post-meal value, and the difference is reported in mmol/L. These are our transparent quality gates, not a reproduction of a published prediction model. Sensor error, prior intake, activity and unlogged meals remain potential influences; repeated observations are needed before inferring stable food responses.

The full personal report is now `symphony-report-v2` and includes these ledgers, their source notes, derived summaries and method boundaries. Use module-specific JSON backups for restoration.

## Research-informed development

The [Research Library](http://localhost:3000/research) maps 44 public references to all 18 original sections. [Development notes](docs/research-informed-development.md) record the adopted patterns, remaining work and evidence boundaries. References include Nightscout, iglu, Open mHealth, Open Food Facts, wger, Medplum, ClinVar, GWAS Catalog, PGS Catalog Calculator, PharmCAT, CPIC, a Hugging Face MedGemma model card and Function's public product announcement.

Sources inform design and method choices; their code, models, databases and proprietary algorithms are not installed or reproduced. Links open source websites without attaching uploaded datasets. The initial references were reviewed on **2026-11-16**, with glucose-audit references added on **2026-11-19** and Medical Records references reviewed on **2026-11-20**, and Genome Tracker sources reviewed on **2026-11-21**. Medication source/validation references were reviewed on **2026-11-22**; Family Hub sources were reviewed on **2026-11-23** and attribution sources on **2026-11-24**, rechecked **2026-11-25**; individual review dates are retained. A separate local Codex task is scheduled daily at 09:00 Asia/Shanghai for incremental research and implementation; normal app sessions do not refresh evidence in the background.

## Storage and exports

Uploads are processed locally and stored in unencrypted browser `localStorage`. New daily ledgers use `symphony:supplements:v1`, `symphony:meals:v1` and `symphony:workouts:v1`. Existing `hp:*:v1` keys are retained for compatibility after the rename. Same-origin scripts and people using the browser profile can access the data. The app bundles its Excel reader and uses system fonts; it does not load an external AI model or send uploaded files to an analysis API.

Browser storage is not a backup and may be cleared. Keep original files. Clear uploaded CGM/genome/lab datasets on Import Data; daily modules support record removal and reviewed backup replacement. Reports explicitly export personal data when requested; demo values are omitted from the personal JSON report. Reports include source filename, upload time, normalization units, methods, quality notes and references.

Do not commit personal data. `.gitignore` excludes `data/`, `imports/`, `exports/`, private environment files and local test artifacts. Files elsewhere still need review before committing.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

Tests also cover label unit/basis handling, planned/completed separation, missing nutrient values, external-load normalization, backup validation and observed meal-window gates. Tests cover parsing, declared units, invalid dates, missing data, time weighting, range boundaries, GMI availability, local-day grouping, lab reference intervals, unit/lab separation, genome no-calls, CSV exports and demo/personal report boundaries. CI runs these checks against a clean install.

## Use and limitations

Remaining demonstration pages include a fictional Morgan family and illustrative genetic, clinical and lifestyle interpretations. The working Family Hub contains only entered profiles and does not use these fictional people. These examples have not been validated for clinical decisions. Imported measurements are useful for personal organization and exploration; the application does not diagnose conditions or recommend medication changes.

Demo / educational use only. No warranty. The `symphony-*.jpg` screenshots show the refreshed interface with synthetic examples. Other screenshots in `docs/screenshots` predate the refresh and are historical references.

## Timestamp input correction — 2026-12-08

New CGM imports require a clock time. Offset-free date-times that fall inside a skipped local clock interval are excluded rather than silently shifted. Explicit offsets preserve their instants, and laboratory collection dates retain date-only validation. Repeated local times still use the earlier runtime instant; use explicit offsets to distinguish them.

Twenty-nine independent Python/ZoneInfo reference cases across seven zones agree with the parser. Eleven new regression/integration tests bring this main-based branch to 171 passing tests; typecheck and production build pass. See [method, sources and reproduction](docs/methods/timestamp-validation-v1.md) and the [remaining-feature queue](docs/remaining-features.md). The separate cadence/export proposal in PR #12 still awaits its manual file-download check.

## Timestamp provenance — 2026-12-09

New CGM imports retain compact timestamp text, parsed-record positions and applied-offset columns. Personal report JSON adds a timestamp audit, preserving import-time interpretation when reports are generated in another zone. Legacy imports remain explicitly unrecorded; inconsistent metadata is flagged. This is internal consistency checking, not source authentication or device-clock validation.

All 186 tests, typecheck and production build pass. The 8,640-reading reference retains exact summary results and measures serialized storage overhead. See [method and primary references](docs/methods/cgm-timestamp-provenance-v1.md), [synthetic report example](docs/validation/cgm-timestamp-provenance-example-2026-12-09.json) and [validation](docs/validation/cgm-timestamp-provenance-2026-12-09.json). The existing visual scheme and pending PR #12 handoff are preserved.

## Explainable CGM exclusions — 2026-12-10

New imports retain full primary rejection counts and bounded examples from the first 200 rejected parsed records. Personal report JSON explains timestamp/value failures, flags excerpt truncation and states how many examples were omitted. Legacy diagnostics remain unrecorded; inconsistent metadata is flagged. Excerpts can contain personal data and do not authenticate the source or correct missingness bias.

All 202 tests, typecheck and production build pass. See [method, references and reproduction](docs/methods/cgm-row-diagnostics-v1.md), [invented report example](docs/validation/cgm-row-diagnostics-example-2026-12-10.json) and [10,002-record reference](docs/validation/cgm-row-diagnostics-reference-2026-12-10.json). This is a parser/storage/report improvement; the existing interface and pending PR #12 browser handoff are preserved.

## Repeated local-time review — 2026-12-11

Personal report JSON now exposes candidate instants for retained offset-free readings in the recorded import zone. Repeated times, recorded-instant mismatches and unassessed local readings receive a source-review flag. Current host zone rules are used; this does not authenticate source zones, resolve folds or alter stored readings and statistics.

All 229 tests, typecheck and production build pass, including 35 independent Python/ZoneInfo candidate sets across 15 zones. See [method, assumptions and references](docs/methods/cgm-local-time-audit-v1.md), [actual invented report](docs/validation/cgm-local-time-example-2026-12-11.json) and [8,640-reading reference](docs/validation/cgm-local-time-reference-2026-12-11.json). Audit details currently appear in JSON; the existing UI and pending PR #12 manual handoff are preserved.

## Repeated-time sensitivity — 2026-12-12

Personal report JSON now compares recorded/all-earlier/all-later assignments for eligible retained readings. It reports changes in mean, observed TIR, CV, cadence, duration and coverage; colliding scenarios are blocked without dropping measurements. These are hypothetical policies, not confidence bounds, source corrections or accepted clock choices. Stored data and primary statistics remain unchanged.

All 247 tests, typecheck and production build pass. See [methods and references](docs/methods/cgm-fold-sensitivity-v1.md), [independent Python comparison](docs/validation/cgm-fold-reference-2026-12-12.json) and [actual invented report](docs/validation/cgm-fold-example-2026-12-12.json). The established visual scheme and PR #12's pending manual handoff are preserved.

## Reports source review — 2026-12-13

Reports now shows glucose source checks, exclusions, repeated-time candidates and hypothetical comparisons in the existing visual scheme. Missing/inconsistent audits and collision-blocked comparisons stay explicit; no source policy or stored readings are changed.

All 254 tests, typecheck and production build pass. See [method, references and browser-test scope](docs/methods/reports-source-review-v1.md) and the [desktop UI proposal](docs/screenshots/symphony-source-review-desktop-2026-12-13.jpg). Populated screenshots use invented component fixtures; production file-import/download completion and user visual acceptance remain unverified.
