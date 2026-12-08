# Timestamp input validation v1

Implemented and checked 2026-12-08 on an isolated branch from main `b39637d6b5bfadd4840ea4c54f2aa81e0c848b71`. The unfinished cadence/export proposal in PR #12 and its manual browser handoff remain separate. This is an input-validity correction, not a new glucose estimator, clinical interpretation or interface redesign.

## Observed failure and resulting behavior

In America/New_York, JavaScript converted `2026-03-08T02:30:00` into `2026-03-08T07:30:00.000Z`, which displays as 03:30 after the clock jump. That input wall time never occurred. In a three-row CGM example, a skipped 02:00 value also collided with a real 03:00 value and was reported as a duplicate rather than an invalid timestamp. A date-only CGM row was accepted as UTC midnight even though it did not locate an observation within that day. [Actual before-change output](../validation/timestamp-before-2026-12-08.json) records these behaviors on the main-based checkout.

The shared parser now checks all local calendar/clock fields against an offset-free date-time after native Date conversion, including milliseconds. If conversion moves the input into another local time or date, the input is held as invalid. This catches one-hour gaps, half-hour gaps and a skipped civil day without assuming that every transition is 60 minutes. Validity is conditional on the executing device's zone and rules; it does not locate a naive export from a different source zone.

CGM CSV/Excel normalization also requires a clock-bearing timestamp. Date-only CGM rows follow the existing invalid-row exclusion/count behavior; an entirely invalid file produces the existing no-valid-readings error. Laboratory collection dates remain date strings and retain their existing date-only calendar validation. The shared local ledger conversion now rejects skipped wall times through the same parser. No saved browser data is migrated or reinterpreted.

Explicit offsets and Z still define instants independently of the device zone. An explicit offset does not assert agreement with an unrecorded named source zone. Repeated local times still select the earlier legacy-Date instant: a simple wall-field check cannot detect ambiguity when both instants have the same fields. Use explicit offsets to distinguish repeated readings; a reviewed named-zone/disambiguation policy remains unfinished. Existing millisecond precision and fractional truncation are retained.

## Primary references and decisions

1. [ECMAScript Date.parse](https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-date.parse), Date Time String Format and [UTC conversion](https://tc39.es/ecma262/multipage/numbers-and-dates.html#sec-utc-t), accessed 2026-12-08; the live document identifies itself as the ECMAScript 2027 specification draft. Inspected the distinction between absent-offset date-only UTC forms and local date-time forms, and the specified earlier/repeated and forward/skipped conversion. Informed separating calendar dates from CGM instants and explicitly checking skipped local fields. Symphony retains its existing narrower grammar and does not claim full ISO or ECMAScript-parser conformance. No specification text or algorithms were copied.
2. [date-fns parseISO source](https://github.com/date-fns/date-fns/blob/0326706cfc542096b750a1e84cfe140736b81dbd/pkgs/core/src/parseISO/index.ts), commit `0326706cfc542096b750a1e84cfe140736b81dbd`, package metadata **4.2.1**, accessed 2026-12-08. Inspected date/time splitting, explicit-offset parsing, the local setFullYear/setHours branch and MIT LICENSE.md. Informed treating offset-present and local inputs separately. No source/library was copied, installed or executed. Its date-only/local normalization and transition policy are not claimed equivalent to Symphony's input gates.
3. [Python ZoneInfo documentation](https://docs.python.org/3.13/library/zoneinfo.html), accessed 2026-12-08; executed the already installed **Python 3.13.7** standard library. Inspected IANA system-data resolution and the fold=0/fold=1 behavior. Informed an independent reference that enumerates both fold candidates, converts each through UTC, retains only candidates that return to the requested wall time, and chooses the earlier valid instant for legacy-compatible repeated times. ZoneInfo construction itself does not reject gaps by default. Python uses the PSF license; no Python runtime, timezone database or third-party source is bundled in the app.

[Temporal disambiguation documentation](https://tc39.es/proposal-temporal/docs/zoneddatetime.html#disambiguation) was also inspected as a future policy reference. No Temporal/polyfill implementation was installed or used. This bounded correction is not Temporal's complete reject-disambiguation policy.

Scientific context: [Yu et al., arXiv:2410.03091v1](https://arxiv.org/html/2410.03091v1), CC BY 4.0 preprint, was rechecked for its time-indexed TIR functional. Its population estimator, missingness assumptions and reported performance were not reproduced or adopted for timestamp parsing. The HF [anonymous-4FAD/Gluformer card](https://huggingface.co/anonymous-4FAD/Gluformer/blob/main/README.md) was re-screened, with no explicitly licensed/evaluated model adopted. A bioRxiv-restricted search surfaced a Dawn Phenomenon study in collection listings, but its DOI text was inaccessible; methods, license and results were not verified or used. No new model, paid service or private health/genome data was introduced.

## Actual validation and reproduction

[Independent results](../validation/timestamp-zoneinfo-2026-12-08.json) contain **29 exact timestamp checks in seven zones**: UTC, Shanghai, Kathmandu, New York, Berlin, Lord Howe and Apia. They cover 14 ordinary local inputs, five explicit offsets, seven skipped times and three repeated times. All 29 Node outputs match the Python-derived expectations. The result records system TZif hashes and its 2026f-rearguard database, versus Node 24.7.0 / ICU 77.1 / timezone data 2025a. Agreement on these cases does not establish global timezone-engine parity or future-rule equivalence.

Eleven new regression/integration tests consume the frozen Python expectations, check the CGM date-only boundary, verify that a skipped input is excluded instead of deduplicated into a real reading, preserve both explicit-offset fold instants and their missing interval, and check the shared ledger/date-only boundary. The main-based suite has **171 passing tests**; typecheck and production build pass. PR #12's separate draft-only tests are not removed by this branch. Existing UI components and styles are unchanged; browser actions were not performed while the earlier manual takeover remains pending.

From the repository root with npm dependencies installed:

```sh
python3 scripts/benchmarks/timestamp-zoneinfo-reference.py --output /tmp/symphony-timestamp-reference.json
npm test
npm run typecheck
npm run build
```

The optional Python comparison is offline and uses only the standard library and inspectable system zone files; it records their versions/hashes and fails on mismatches. Node CI uses the frozen Python expected values and does not require Python. Original source-zone intent cannot be recovered from already normalized readings; raw timestamp preservation, named-zone selection, fold review and per-row diagnostic provenance remain next work. These are numerical/input reference checks, not clinical validation.
