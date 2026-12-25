# Phase 8 operations and release runbook

**Hold release.** This branch prepares a synthetic staging build and disposable services. No live receiver, hosted staging tenant, production account build, backup policy or recurring dispatcher is provisioned. See the [workflow](../.github/workflows/ci.yml), [database design](database-architecture.md), [account lifecycle](phase-4.md), [reminder protocol](phase-5.md), [analysis contract](phase-6.md) and [browser coverage](phase-7.md). Earlier phase instructions are historical where they differ from this runbook.

## 8A • Safe reproduction

Start with Node 24, npm, a clean checkout and no provider keys. Run these steps from the repository root. Browser tests use fabricated records and mock AI.

```sh
npm ci
npm audit
npm run lint
npm run typecheck
npm test
npm run eval:analysis
npm run build
node scripts/check-staging.mjs
npx playwright install chromium firefox webkit
node scripts/browser-policy.mjs
npm run test:e2e
npx playwright test --browser=firefox tests/browser/refinement.spec.ts --workers=1
npx playwright test --browser=webkit tests/browser/refinement.spec.ts --workers=1
```

Use `npm run dev` at 127.0.0.1 port 5173 for guests. Use preview for static assets only. Test servers reserve 4178 and 4179. Do not share these through a tunnel, proxy or port forward.

On Docker Desktop 29.7.2 a sleep-only container on bridge_phase3_loopback published port 65534 as both 127.0.0.1:54526 and [::]:54526. No service was listening. The IPv4 network setting alone was insufficient. See [Docker port publishing](https://docs.docker.com/engine/network/port-publishing/). Desktop and remote contexts are refused before Supabase startup. Use disposable GitHub-hosted Ubuntu for the full suite. Never bypass the guard by running the CLI directly.

For an isolated native Linux sandbox use current Docker Engine with the local /var/run/docker.sock, Compose v2, access to the postgres:17 and Supabase images, free ports 57321, 57322 and 57324, and the locked Supabase CLI from npm. Run `npm run db:start`. The script checks the network option, tests implicit publishing with sleep before starting services and inspects every published binding on matching containers. Inspect `docker ps --filter name=_bridge-phase3 --format '{{.Names}} {{.Ports}}'` independently. Expect only 127.0.0.1 for API, PostgreSQL and test mail. Stop on any extra interface or missing binding. Run `npm run dev:local` for the local account UI and `npm run db:stop` afterwards. Do not print CLI status or reuse local keys. Stopping can retain volumes. Use only fresh disposable runners for reset, database tests and restore. Environment checks are guardrails against mistakes, not access control. Never link to a live project.

## 8B • Security review and configuration

| Area | Evidence, control and residual risk |
| --- | --- |
| Supply chain | Initial npm audit reported five affected packages, one critical, three high and one moderate. Compatible lockfile updates cover Vite, both routers, source-map-js and Zod. Clean install and repeat audit returned zero findings. Advisory counts do not establish reachable exploits. Repeat before release and review CI action and container provenance separately. |
| Browser and API | Vite explicitly binds locally, disables dev CORS and automatic VITE exposure. Generated _headers limits scripts to self, API connections to self plus the staging project, frames, objects, base URLs, referrers and device permissions. An intercepted Chromium test applies the generated headers to both builds without contacting any project. Browser validation initializes Zod in jitless mode before schemas to avoid an eval probe. Styles still allow inline declarations for the existing design. Verify actual [host header handling](https://docs.netlify.com/manage/routing/headers/overview/) over TLS. Functions set their own no-store responses. No production CORS wildcard is needed. |
| Authentication | Email verification, live Auth session checks, account generation guards and aborts remain in place. The default Supabase browser session survives reload in browser storage. XSS or an unlocked shared device remains a risk. Use distinct origins per environment, sign out, avoid third-party scripts, restrict Auth redirects and review session lifetime, email throttles and SMTP before release. Local confirmation and recovery templates use OTP codes. Never reuse development quotas. |
| Authorization | Public personal tables use RLS and owner-scoped policies. Writes go through granted RPCs with actor, session and revision checks. Private schemas restrict grants. Restore must preserve owners, policies and function grants. A service-role key bypasses ordinary client protections. Restrict its runtime and rotate on suspected disclosure. Two-account, anonymous, stale-session and direct mutation tests belong in every migration run. |
| Analysis | Consent precedes sending. The handler now rejects non-JSON submissions, limits origins, rejects extra fields and reads at most 128000 bytes and 20000 characters. The provider origin is fixed and redirects disabled. No SDK retries. Three simultaneous requests per instance and a declared ten per IP per minute are partial abuse controls. Origin checks do not authenticate scripted requests. Leave the optional key unset until edge enforcement, spend limits and provider retention are approved. |
| Untrusted text | Common contact patterns are masked best effort. Treat the entire remaining document as sensitive. Instructions in text are untrusted. Enforce seven bounded findings, exact source evidence, deterministic checks and local fallback. No eligibility or approval decision. Synthetic evaluation cannot measure live model injection resistance. |
| Reminders | Server URLs reject plaintext except exact local endpoints, userinfo, paths and query strings. Supabase requests time out and reject redirects. Relay SDK uses manual redirect handling. Webhook checks JSON, 1 MiB cap, original bytes, constant-time HMAC, five-minute time window, matching UUID and exact versioned shape. Inbox hash and business effect share a transaction. Keep worker destination protections and outbound firewall rules. Limit abusive traffic upstream without blocking legitimate retries. |

### Environment inventory

Inject only the entries needed for each process. Keep secrets outside the checkout, build logs, browser, issue reports and shell history. Never dump the environment. Browser builds receive no server variables in normal operation.

| Process | Inputs |
| --- | --- |
| Guest build | `npm run build` emits dist with no account endpoint. This remains the default Netlify command. |
| Local accounts | The local wrapper supplies BRIDGE_LOCAL_PUBLIC_KEY from the isolated CLI. Only the loopback API is selected. |
| Synthetic staging build | Supply BRIDGE_STAGING_SUPABASE_URL as the dedicated HTTPS project origin without trailing slash and BRIDGE_STAGING_PUBLISHABLE_KEY as its sb_publishable_ key in the build process. Run `npm run build:staging` and isolate dist-staging from dist. Invalid pairs abort. The test build uses a fictional project and checks a random canary without contacting it. |
| Dispatcher | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RELAY_URL, RELAY_API_KEY scoped to this application and environment. Run `npm run dispatch:reminders` once per batch from a trusted scheduler. |
| Receiver | SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for the same project, BRIDGE_RELAY_WEBHOOK_SECRET unique to the integration with at least 32 random bytes. Only Relay operators configure RELAY_WEBHOOK_DESTINATIONS. |
| Operator health | Combined dispatcher and receiver settings for an authorized maintenance process. Run `npm run health`. No public health endpoint. |
| Optional AI function | ANTHROPIC_API_KEY and optionally ANTHROPIC_MODEL server-side only. Leave both absent for offline verification. |

## 8C • Diagnostics and response

The health command sends a ten-second, redirect-disabled HEAD for zero reminder rows and a separate unauthenticated Relay /readyz request. It checks presence of the scoped credential and signing secret. A successful probe alone cannot establish job authorization, worker capacity, secret agreement, browser RLS, email or provider health. Verify those independently. Exit zero requires both probes. Configuration and dependency failures return nonzero.

Browser console events stay on the device. Server events go to process streams. Categorized events accept only known names and outcomes plus a fresh random ID. Analysis failures return that ID in X-Request-Id. Dispatch and verified delivery use opaque event identifiers for correlation. No central collector is installed. Restrict access and define short retention even for these identifiers. Disable body, header and session capture in infrastructure logs. Never attach raw exception dumps, tokens, document excerpts or identifiable screenshots.

* **Temporary** failures include timeouts, throttling and unavailable dependencies. Check health and queue age, allow bounded retry and inspect exhaustion.
* **Action** covers session revalidation, conflicts and configuration mistakes. Reconnect, authenticate or compare drafts before retrying. Repair configuration in the secret manager.
* **Permanent** describes rejection of the current input or unavailable configuration. Correct it before retrying. Fallback preserves a local check. Investigate spikes in fallback, failed or expired leases, rejected signatures and dead jobs.
* Dispatch summaries include counts and duration. An invocation leases up to eight items for 120 seconds. Schedule frequently enough to handle backlog. Track oldest pending age independently. Verify inbox commit before counting delivery. A successful submission alone means queued.

## 8D • Retention, deletion and recovery

| Location | Purpose and lifecycle |
| --- | --- |
| Device | Guest progress persists until cleared. Demo is isolated. Guest import requires consent and verified read-back before optional local removal. Account edits in flight are memory-only. Session credentials persist for restoration. Raw drafts and evidence remain in page memory until cleared or navigation ends the session. Explicit AI submission sends text off device. Downloaded exports and independent guest copies remain under user control. |
| Supabase | Auth stores identities and sessions. Private account data includes profile, workflow, internship, worksheet and flags, seven statuses and versioned analysis metadata for resuming work, plus reminders, consent and notifications. Titles and free text can be sensitive. Never paste documents into other fields. Signing out retains saved data. Clear removes progress and reminders while keeping an empty revision root and identity. Password-confirmed deletion uses a separate fresh session and two-minute challenge. Identity deletion cascades to the account records and original sessions. Other devices may retain a rendered page until revalidation. |
| Operational records | Revision receipts support idempotency. Non-import receipts older than one day are removed on subsequent writes. Imports persist until clear or deletion. Accounts can remain idle indefinitely. Event rows cascade with reminders. The separate replay inbox retains opaque IDs and hashes until the service runs bridge_prune_reminder_inbox for entries older than 90 days. Schedule and verify this before release. Relay retains independent opaque job metadata. An already queued job may outlive the account. Missing, cancelled and superseded reminders suppress its effect. |
| Other processors | Determine contractual retention and deletion for mail, provider, host logs, Relay, snapshots and replicas before collecting personal data. Account deletion does not erase pre-existing backups. Keep a controlled deletion reconciliation process outside the restore point. Do not reactivate deleted identities or withdrawn consents during recovery. |

**Disposable restore exercise.** [recovery.sh](../scripts/recovery.sh) runs only on a fresh hosted stack after database and browser checks. It inserts a synthetic Auth user, progress, flagged answer, seven findings, consented reminder and pending event. It takes a custom-format PostgreSQL dump of auth, public and bridge_private, creates a separate template0 database, removes only its empty public schema and restores with single-transaction error handling. The initial [run](https://github.com/amgazal/bridge/actions/runs/51757119024) found a collision with that template schema before the correction. The check validates representative findings, reminder and event, public table RLS and anonymous grants, then deletes the synthetic identity in the restored database and checks cascades. The temporary archive and target are discarded. No backup artifact leaves CI. This checks logical restore with existing cluster roles. It does not recover a whole cluster, external job storage, hosted Auth settings, secrets, mail or a live cutover.

**Recovery procedure for an approved environment**

1. Define recovery point and time objectives, access owners, encrypted backup schedule, key custody, geographic scope, retention and deletion reconciliation. Record release SHA, migration ledger, role grants, service versions and a verified pre-change snapshot. Prove restoration in a separate restricted project before any migration.
2. On interruption freeze writes, dispatch, callbacks and outgoing mail. Preserve the failed migration position and sanitized evidence. Restore to an isolated compatible target with outbound side effects blocked. Recreate roles, required extensions and provider configuration through approved infrastructure procedures. Never use the CI reset on an existing database.
3. Compare migration versions and row counts, enforce deletion and consent changes since the snapshot, invalidate restored sessions and check two-account isolation. Verify stale revisions, exports, password recovery and deletion on synthetic accounts. Reconcile event IDs, inbox hashes, pending leases and Relay state before resuming. Suppress uncertain deliveries. Require operator sign-off before shifting traffic.
4. For interrupted synchronization keep the verified tab open, reconnect and retry the same request. Compare a conflict with the saved copy before choosing a version. For an uncertain import reread the account and reuse the same import receipt. Keep guest data until read-back. Expiration, reload or sign-out can discard unsaved memory. Never promise offline cold start.
5. Record elapsed recovery time and any data gap. Retire the failed copy securely after the retention review. Prefer a reviewed forward repair when schema compatibility permits. Do not assume reverting frontend code reverses database changes.

## 8E • Staging and independent Relay verification

Use a distinct HTTPS origin, synthetic Supabase project and isolated mail sink. Pin the [Relay implementation and scoped destination contract](https://github.com/amgazal/relay-queue/blob/477500f1b1f5eb0e3435b331dd39f6beae58426d/docs/APPLICATIONS.md). Use a different Relay application, signing secret and key for every environment. Keep databases and deployments independent. CI checks the SDK against that revision, starts an API with a separate database and issues ephemeral app keys. The real API case creates and dispatches a reminder, replays the request, tests foreign access and cancels before execution. The separate worker check tests queued execution, retry exhaustion, an unconfigured destination and restart recovery. Signed fixtures invoke Bridge directly, including invalid signatures, delayed and duplicate events, changed bodies, cancellation, consent withdrawal and outdated revisions.

**Blocked acceptance gate.** Neither an unsigned job completion nor a signed fixture proves actual worker-to-Bridge HTTPS delivery. Scoped destinations require public IPv4 and valid TLS. Never expose a laptop, use a legacy alias or weaken SSRF, DNS, redirect or certificate protections. Obtain explicit authorization for a compliant non-production receiver and credentials first.

1. Verify matching staging project references, OTP templates, synthetic mail sink, scoped worker on default queue, clock synchronization and alias reminder-events pointing to /api/relay-reminder-webhook. Run health. Never put an address, personal ID, title or secret into the job.
2. Sign in with a synthetic verified account. Create a near-future reminder with consent, run the dispatcher, and match its opaque event ID to the one queued job and stable idempotency key. Verify queued, running or attempt history, signed receipt, inbox commit and exactly one in-app notification with delivered status.
3. Repeat with a controlled transient receiver outage and worker restart. Confirm retry, fresh signature and a single effect. Cancel and reschedule before delivery. Check stale suppression and account isolation. Confirm no duplicate on replay. Compare the dispatcher reconciliation result with the UI. Keep sanitized times and outcomes only. Remove disposable test accounts and revoke temporary credentials.

## 8F • Release and rollback gates

All unchecked items require release-owner evidence in the intended environment.

- [ ] Confirm approval, exact SHA, green three-browser CI, clean install, audit, secret scan and protected deployment permissions. Document on-call ownership, incident contacts and recovery objectives.
- [ ] Verify independent configuration above, synthetic trials, redirect allowlist, OTP mail, time synchronization and budget controls. Use a separately reviewed production account build. Never promote dist-staging. Confirm default guest behavior if accounts are intentionally absent.
- [ ] Restore and validate an encrypted backup first. Compare migration ledger and apply only pending files in order under [supabase/migrations](../supabase/migrations) — 00100 progress, 00200 repository, 00300 sync, 00400 reminders and 00500 analysis. Check grants, RLS, anonymous denial, cross-account access and stale credentials after replay.
- [ ] Verify HTTPS, SPA routing, function paths, actual response headers, no-store, allowed origins, body caps, timeouts, throttles, secret segregation and sanitized platform logs. Keep AI disabled until approved. Verify provider outages still permit local analysis.
- [ ] Verify database and Relay readiness, recurring dispatch and prune schedules, worker consumption, signed callback acceptance, cancellation, dead-job handling, retry alarms and retention. Require the complete trial above.
- [ ] Smoke test narrow and wide layouts, keyboard navigation and focus, institutional disclaimer, guest reload, demo exit, document edits, account verification and recovery, explicit import, conflicting tabs, offline recovery, export, reminder delivery and password-confirmed deletion with synthetic data. Check the other account remains unaffected.
- [ ] On data exposure, cross-account access, lost writes or duplicate delivery, halt affected traffic and processing, restrict access, revoke compromised secrets and sessions, involve the privacy and incident leads, preserve sanitized evidence and assess required notifications. For AI failures remove provider access and keep local analysis available.
- [ ] Roll back static and function artifacts together to the last compatible approved build. Pause dispatch during mixed revisions. For schema incompatibility follow the isolated recovery procedure. Repeat health, isolation and smoke checks before reopening traffic. Review queue age, error rates, duplicate counts and deletion reconciliation after recovery. Document incident cause and corrective tests.

**Release decision.** High priority blockers are live callback verification, authenticated deployment configuration, restore and deletion reconciliation on the intended platform, operational ownership and privacy controls. Medium risks include token storage on shared devices, missing external alert delivery, unverified provider and rate-limit behavior, cold-start offline loss and late jobs. Recheck bundle cost and accessibility with real assistive technology. No new institutional requirements are implied.
