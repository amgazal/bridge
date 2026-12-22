# Phase 6 • Offer-letter reliability and privacy

Baseline [16aec3e](https://github.com/amgazal/bridge/commit/16aec3ef8f59945445582b507a061d7dd885cdc9). All examples are synthetic. Completeness describes text Bridge could identify. Only the relevant institution can make an official decision.

## Audit and implementation

* Phase 5 accepted an exact quote for the wrong requirement, could borrow dates from nearby labels, combined unrelated address fragments and counted surrounding paragraphs as duties. Conflicting values and profile mismatches could leave every item present. The new rules check calendar order, distinct values, tentative wording, a bounded duties section, adjacent address components and a dated signer block. The comparison runs on device and downgrades conflicts to unclear. Old all-present records with a mismatch require rechecking.
* Both implementations produce seven ordered findings, each present, missing or unclear. Bridge computes round(100 × (present + unclear / 2) / 7). Only seven present items with no unresolved mismatch qualify for the highest band. The source badge identifies which path finished. The existing session, request sequence and document/input revisions fence late results.
* The provider now supplies only ID, status and quote. The function treats document JSON as untrusted, checks both masked and original text, and returns the existing browser envelope with controlled prose. The browser repeats validation. Every ID must appear once. Present requires a matching local finding and a contiguous quote after whitespace normalization. A date or hours quote must include the matching value, duties need a substantive excerpt and a signature quote must identify the signer. Missing cannot carry evidence. A legacy bounded score is ignored and recalculated. This conservative approach can reject valid unfamiliar formats. A model can still omit real details. Quotation and keyword checks cannot prove semantic correctness or defeat every embedded instruction.
* The existing local and sample options require no credential. Only **Send to Claude** submits a draft. The server receives the full text and masks common email, US phone and hyphenated SSN patterns before sending the rest to Anthropic. Names, dates, address and other identifying data can remain. Remove sensitive details first. No profile or worksheet accompanies the request. Cancellation drops the result and propagates an abort where supported. It cannot recall delivered text or guarantee cancellation of charges.
* The original 20 s provider timeout, 25 s browser budget, zero SDK retries and configured Netlify rate limit of ten requests per IP per minute remain. The server applies a deadline signal to the provider, rejects cross-origin browser requests, caps the body at 128,000 bytes, requires 40–20,000 characters and caps generation at 2,200 tokens. Three requests can be active per function instance. These controls do not impose a global spending quota. The Vite adapter bounds buffering and logs a fixed failure message. SDK logging is off, responses are no-store and errors use controlled copy. Failed, unavailable or unusable requests fall back locally. User cancellation produces no new finding.
* No analysis queue, Relay payload, analytics or application logs receive letters. The shared bounded body reader preserves the webhook's original byte limit and raw bytes. Hosting logs, provider retention, deployed throttling, model availability and paid performance require separate verification.

## Reproducing the evaluation

With Node 24 run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run eval:analysis`, `npm run build` and `npm run test:e2e` with Playwright Chromium installed. Use `BRIDGE_BROWSER=chrome` for installed Chrome. Keep the local Docker stacks stopped. Database resets, SQL invariants, authenticated browsers and the pinned Relay API run in disposable GitHub Actions infrastructure.

[Fixtures](../tests/evaluation/letters.ts) assign seven expected labels per example in contract order. A structured template and narrative letter vary individual clauses. The set includes an empty template, omitted details, deadlines, placeholders, calendar errors, conflicting schedules, profile mismatches and instruction-like text. Use the same fictional employer, dates and hours from the [runner](../tests/evaluation/analysis.test.ts) for both revisions. The Phase 5 comparison used its archived analyzer with only TypeScript import extensions adjusted for Node.

| Local rules | Exact three-class matches | Present precision | Present recall | False ready | Complete flagged for review |
| --- | ---: | ---: | ---: | ---: | ---: |
| Phase 5 | 242/315 | 225/252 | 225/268 | 2/38 | 7/7 |
| Phase 6 | 313/315 | 266/266 | 266/268 | 0/38 | 2/7 |

Metrics pool requirements across 45 letters. A first shift phrasing and short substantive duties still trigger review. The examples share wording and were designed alongside the rules. This measures regression behavior on a small, skewed dataset. It cannot estimate real student outcomes.

The separate mocked browser contract has one valid response with a misleading score, five unsupported evidence cases and six structural or consistency errors. All 12 produced the expected validation outcome, no unsupported claim passed and 11/11 invalid responses recovered locally. Unit tests also replace the SDK to exercise cancellation, masking, truncation, network errors, concurrency and timeout recovery. No live model evaluation occurred.

## Retention and account exports

The draft and evidence exist in the active page session. Saved results contain statuses, source, timestamp, revisions, demo and mismatch flags, plus paired contract and implementation versions (both 2). Legacy rows remain unversioned. The migration preserves the snapshot envelope, revision locks, idempotency receipts, row policies and reminder wrapper. Editing relevant inputs invalidates results. Clearing saved progress or deleting the account removes associated analysis records. Guest progress is separate. Other personal fields such as employer, schedule and reminder titles remain sensitive. Avoid pasting letter text into these fields.

The authenticated bridge_export RPC combines progress and the existing owner-scoped reminder list under the account transaction lock. Browser validation projects reminder and instance IDs, title, wall time, zone, scheduled instant, consent, revision and status, including cancelled reminders. Delivery events, leases, credentials and Relay identifiers are excluded. Downloaded copies remain under user control.

Keep pending events while delivery or cancellation needs them. Preserve terminal events and deduplication information through the verified retry and replay window, then minimize or purge them. Keep analysis metadata only while needed for the saved workflow. Before production, define inactivity limits, backup expiry, log redaction, external provider agreements, deletion verification and an audited cleanup schedule. No retention scheduler was enabled.

## Manual checks

1. With no provider key, open the offer checker and try the sample. Confirm local analysis at 86% and no analysis request. Paste a synthetic fixture, change its year or add conflicting hours, then recheck and inspect the affected item.
2. Select **Send to Claude** only with the key disabled. Verify local fallback. Use browser throttling to cancel while pending. Confirm that editing works and a late response leaves the page unchanged.
3. Reload a personal check. Verify source and statuses survive without draft or quotes. Edit the internship and confirm that a fresh check is requested.
4. In an isolated test environment with migrations applied, create a reminder, withdraw consent, cancel it and export saved progress. Inspect the reminders array, then sign in as an independent test user and confirm isolation. Use the hosted tests while local stacks remain unsafe.
