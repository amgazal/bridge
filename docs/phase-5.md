# Phase 5 • Workflow reminders

## Handoff

Phase 5 started from [Phase 4](https://github.com/amgazal/bridge/commit/5dbd68ce512c1b5ac203b289327a75fc0f7d96a9) and its [hosted regression run](https://github.com/amgazal/bridge/actions/runs/51006477872). The development branch was phase-5-relay-reminders. Copilot left five tracked edits and fifteen new files. The dashboard panel, database migration, dispatcher, SDK copy, webhook, in-app transport, unit tests and partial database coverage were present. The workflow and browser tests were unchanged from Phase 4.

The handoff exposed these integration issues.

* Phase 3 replaces workflow rows during ordinary saves. The original cascading foreign key would remove reminders on every save. The new write wrapper defers the ownership check and prunes reminders only for attempts absent at the end of the transaction. Clearing progress or replacing attempts can remove their reminders.
* The original grant named a bytea parameter for an RPC taking text. Unqualified event identifiers also collided with PL/pgSQL parameters. The migration now qualifies those references and grants execution on the actual signature.
* Leases could be acknowledged after expiry or exceed the attempt constraint. An unacknowledged job could be submitted again after cancellation. The dispatcher now fences stale responses, bounds retries and handles an already cancelled job after a lost response.
* The launcher passed the Supabase service role into both Vite and Playwright. The child environment is now allowlisted. Only the database suite receives the disposable server credential. The local stack startup script requests shutdown when it cannot verify loopback publishing. Do not run either stack on the development machine until its port behavior is independently verified.
* The tampering test set the opening brace to its existing value. It now changes signed whitespace. The panel now uses Bridge design tokens, distinguishes load failure from an empty list, includes UTC, filters by active attempt and supports refresh.

## Runtime contract

1. An authenticated user chooses a title, wall time, timezone and in-app consent on the CPT dashboard. Guest and demo sessions do not access reminders. Only the verified owner may use the list, save and cancel RPCs. RLS restricts table reads and direct client writes are revoked.
2. PostgreSQL checks the owner, workflow, revision, timezone and horizon. Minute-resolution wall times must correspond to a unique future instant within 365 days. Nonexistent and repeated daylight-saving times are rejected. A user can withdraw consent after the original time has passed.
3. A single transaction writes a reminder and its versioned outbox event. Editing supersedes prior events. Cancelling withdraws consent. A queued job with a known ID is eligible for cancellation. The delivery check is authoritative even when cancellation loses a race.
4. The server command `npm run dispatch:reminders` processes one batch. A trusted scheduler would have to invoke it repeatedly. No scheduler or public receiver is provisioned here. Claims use row locks with SKIP LOCKED, random lease tokens and 120-second leases. A batch holds up to eight claims. Interrupted workers lose authority when their lease expires. Transient submission and cancellation failures use bounded exponential retry with an eight-attempt budget. Relay receives a stable key per event and the original delay on retry. Delays are relative to admission, so delayed admission may produce late reminders.
5. The dispatcher reconciles known jobs around their due time. Dead or missing jobs and success without a matching inbox effect are failures. A new edit can schedule a new revision. An already admitted opaque job may remain queued after deletion or an ambiguous submission. Bridge suppresses obsolete callbacks.
6. The function accepts bounded JSON POST bodies and checks timestamp skew, the event ID, HMAC-SHA256 over the exact transmitted bytes, and the strict versioned event contract. It rejects inconsistent replays. The database serializes each inbox event and rechecks the account, reminder owner, revision, status, consent and due time. Early requests receive a retryable response. One transaction commits the inbox disposition and at most one in-app notification. No email, SMS or operating-system notification is sent.
7. Open the dashboard or select Refresh reminders to see the delivery state. A visible idle dashboard also refreshes every minute. No official deadline or authority decision is inferred.

## Privacy and operations

The server dispatcher needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RELAY_URL and RELAY_API_KEY. The webhook server needs the Supabase settings and BRIDGE_RELAY_WEBHOOK_SECRET. Supply these through a server secret manager. Never use a VITE prefix. Neither server command is required for local guest testing. The SDK runtime and declarations are pinned to [Relay 477500f](https://github.com/amgazal/relay-queue/tree/477500f1b1f5eb0e3435b331dd39f6beae58426d/packages/relay-sdk).

The persistent job uses webhook.deliver on the default queue. Its payload has exactly the destination alias reminder-events, an opaque event UUID, event type bridge.reminder.due.v1 and a data object containing only contract_version 1. Relay can observe scheduling metadata and event IDs. No title, email, user or workflow ID, student record, raw document, credential or destination URL belongs in a job. Logs use event UUIDs, bounded categories, operation counts, outcomes and elapsed time. Do not log CLI status, request bodies or headers.

Titles and scheduling details stay in Bridge. Removing an account deletes reminders, notification rows and linked outbox rows. The private inbox retains event IDs, body digests, times and dispositions. Its service-only pruning function removes rows older than 90 days when invoked. It does not run on its own. Account progress export currently covers the Phase 4 progress snapshot. Reminder records are separate. Define retention jobs, export scope and operator access before any hosted rollout.

## Verification instructions

Use Node 24. Keep local Docker stacks stopped. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `BRIDGE_BROWSER=chrome npm run test:e2e`. The unit suite uses a temporary loopback stub. With `npm run dev`, confirm guest and demo dashboards have no account reminder controls.

Use the dedicated branch's hosted Bridge checks for database and authenticated scenarios. The workflow starts disposable Supabase on a dedicated network, replays migrations and runs SQL assertions. It checks out pinned upstream Relay, compares the SDK runtime and type declarations, starts a separate Compose API and PostgreSQL database, and issues two application-scoped credentials in the test process. It exercises submit, idempotent replay, list, get, application isolation and cancellation. A separate suite invokes the Bridge handler directly using synthetic signed requests. The browser scenario covers creation, consent, editing, timezone, withdrawal, cancellation and an axe scan. Both stacks are scheduled for cleanup even on failure.

For manual acceptance on a future approved isolated runner, register a synthetic account through the development inbox, complete the profile and open Dashboard. Choose a UTC time tomorrow, check consent and save. Edit the title and time, reload, then withdraw consent and cancel. Confirm the guest and demo views remain separate. For delivery evidence, review the signed fixture results, including the early, duplicate, obsolete and deleted-account cases.

## Verification boundary and next phase

The CI API exercise deliberately starts no Relay worker. Application-scoped destinations require HTTPS and public permitted addresses under [Relay's destination policy](https://github.com/amgazal/relay-queue/blob/477500f1b1f5eb0e3435b331dd39f6beae58426d/docs/APPLICATIONS.md). No legacy exception, DNS override, public tunnel or development receiver is used. API acceptance and signed handler tests cannot establish a complete worker-to-Bridge delivery path.

For Phase 6, prioritize an independently reviewed staging design, managed secret rotation, scheduling and pruning, account export coverage, outbox lag and failure alerts, and a recovery runbook. Any real callback exercise requires separate authorization for a compliant destination. Keep production and Relay changes outside that work unless separately approved.

## Handoff verification record

Local clean installation, lint, type checks, production build, 102 Vitest cases and 14 guest Chrome cases passed. Guest accessibility scans ran. The production output had no service-role, Relay credential or local API markers. The main JavaScript measured 137.69 kB gzipped, up 2.09 kB from the Phase 4 measurement. No Docker service was started locally.

The proposed hosted run contains 15 existing database tests, 9 reminder database and integration tests, 13 existing authenticated browser cases and 1 reminder browser case. These 38 cases and the separate SQL checks require hosted verification. The 116 local passes alone do not establish a full Phase 4 regression pass or a successful real Relay call. Check the branch's actual run and test counts before treating the migration or integration as verified.

## Change inventory

| Area | Files |
| --- | --- |
| Dependency and CI | .github/workflows/ci.yml, package.json, package-lock.json, tsconfig.functions.json, vendor/relay-sdk/{README.md,index.d.ts,index.js,package.json} |
| Launch and dispatch | scripts/{local.mjs,start-local.mjs,dispatch-reminders.mts} |
| Dashboard | src/features/dashboard/{DashboardPage.tsx,ReminderPanel.tsx,reminders.css} |
| Server | src/server/reminders/{dispatcher.ts,notification-transport.ts,types.ts}, netlify/functions/{relay-reminder-webhook.mts,shared/relay-webhook.ts} |
| Database | supabase/migrations/20261222000400_reminders.sql |
| Verification | tests/auth/accounts.spec.ts, tests/local/reminders.test.ts, tests/unit/{reminders.test.ts,reminderPanel.test.tsx} |
| Report | docs/phase-5.md |
