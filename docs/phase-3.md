# Phase 3 • Authentication and secure persistence

## Run locally

Use Node 24, npm, Docker with Linux containers, and a private development machine. The lockfile pins the CLI. No linked project, Supabase login, production environment, service key, Anthropic credential or Relay service is required. Keep the existing browser-only mode with `npm run dev`. Account mode is opt-in through the local launcher. Production builds continue to use guest storage.

**Network precaution** — Local Supabase uses development credentials and an unauthenticated mail viewer. Use only synthetic data. The launcher requests a [loopback Docker network](https://supabase.com/docs/guides/local-development). Some [Docker Desktop installations override that setting](https://github.com/supabase/supabase/issues/51027), including the verification machine. Set Docker Desktop's port binding to *Localhost by default* before starting, or use an isolated development environment. Check the actual ports. A warning means the stack may be reachable from the network. Stop it immediately on an untrusted network. Never put personal information into the local inbox.

```sh
npm ci
npm run db:start
docker ps --filter name=bridge-phase3 --format '{{.Names}} {{.Ports}}'
npm run dev:local
```

Open [Bridge](http://127.0.0.1:5173/account) and [Mailpit](http://127.0.0.1:57324). The API uses 57321, PostgreSQL 57322, and the reserved shadow port is 57320. Use a unique address under example.test, a synthetic password of at least ten characters and the eight-digit code. Confirmation and recovery messages stay in Mailpit. Use the exact loopback origin consistently for browser storage. The launcher only passes the local publishable key into the Vite client. It disables external AI for the development session. Keep CLI status output private.

On first start the CLI creates the stack and applies versioned migrations. Restarting may restore a saved volume. After migration edits, **db:reset deletes the dedicated local Bridge database**, including synthetic accounts. Run it only on disposable fixtures. It does not remove browser records or necessarily empty the inbox. Sign out or use a fresh browser context after a reset.

```sh
npm run db:reset
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:sql
npm run test:db
npm run test:auth
npm run db:stop
```

Set BRIDGE_BROWSER=chrome before the Playwright commands to use installed Chrome instead. The browser suites run independently on ports 4178 and 4179. The SQL test uses psql inside the named local container. DB and auth tests create fresh synthetic users and inspect matching test mail over loopback. Stop preserves a development backup. Treat backups, mail, test artifacts and browser sessions as private. Repeated runs can hit local Auth limits.

## Architecture and boundaries

The [Phase 2 design](database-architecture.md) is the historical specification. The two [migrations](../supabase/migrations/) are authoritative for this local implementation.

* Guest progress uses the existing browser repository. The demo overlays personal state in memory. Neither path imports, merges or copies progress into an account. On a shared browser, anyone who returns to guest mode can read that browser's guest progress. Clear guest data separately before sharing a device.
* [Account lifecycle](../src/auth/Accounts.tsx) uses Supabase Auth events, a server-verified user and a live session check before mounting a repository. The SDK stores its ordinary session in browser storage under bridge.auth and handles refresh. Treat browser script execution as a sensitive trust boundary. URL session detection is disabled. Email [code verification](https://supabase.com/docs/reference/javascript/auth-verifyotp) for reset uses a separate memory-only client, then requires normal sign-in. Sign-out is scoped to the current session and propagates across tabs. Revocation elsewhere can leave an already rendered view until revalidation or expiry. Database access checks the live session on each request.
* A generation counter rejects delayed identity checks. On session change the old signal aborts, old credentials are detached, the editor remounts, and the old document component cancels analysis. Each request is bound to a verified owner and a session-scoped access token. On refresh the same verified identity may retain the editor. Failed revalidation or token expiry hides it. A request committed before logout may remain in the original account.
* The [Supabase repository](../src/persistence/supabase.ts) shares the Phase 2 projection and validation with browser and memory adapters. It blocks writes before load. It sends one personal aggregate, without demo fields, letters, excerpts or model explanations. Typed columns store only the current seven findings, source, timestamp, mismatch and revision metadata. Free-text worksheet answers and internship fields are still sensitive. No content filter can prevent pasting a letter into a free-text field.
* All seven public tables use [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security). Anonymous access is revoked. Authenticated users can directly select only their rows with a live session. No direct client mutation grants exist. Composite references and immutable key triggers enforce ownership independently. An account root references auth.users with cascade. The SQL test simulates trusted deletion inside a transaction. There is no self-service Auth account deletion endpoint in this phase.
* bridge_load and bridge_write are narrowly granted security-definer functions with empty search paths. They check the authenticated UID and live [session](https://supabase.com/docs/guides/auth/sessions), lock per account even before creation, and lock the session row. The write locks the profile and checks an opaque UUID token. Each successful transaction advances the numeric revision and rotates the token. The primary instance occupies position zero, preserving its identity even if no workflow is selected. Children are replaced in one transaction. Empty internships omit a row. Constraints check owner/revision pairs and deferred completeness. Invalid changes roll back. This favors simplicity for small drafts, at the cost of rewriting children on frequent edits.
* Clear deletes workflow rows and erases profile fields, retaining only an empty ownership and revision root. A stale writer receives a conflict even after clear. The adapter carries the new token for the next edit. Failed clear blocks subsequent writes until reload. Clear, sign-out and Auth deletion are separate operations. Conflicts preserve the visible draft for review. Reload discards unsaved edits. There is no offline queue, background synchronization or automatic merge.

## Manual review

1. Save a synthetic guest profile. Register account A, confirm the email code, and check that its profile starts empty. Save different progress, reload and open the demo. Exit and check that A is unchanged.
2. Check a fictional letter locally. Inspect the bridge_write request body only, keeping authorization headers private. Reload and confirm the score remains while the letter and evidence disappear.
3. Open two tabs on the same account. Save in one, then edit the stale tab. Expect a conflict. Reload and clear account progress. Signing out should restore guest progress. Sign in as a second synthetic user and confirm A's data is absent.
4. Request a reset code, change the password and sign back in. Stop the stack after testing.

## Proposed Git checkpoints awaiting approval

The shared branch remains main at 5fa3cca. Preserve the current directory and reconstruct the reviewed snapshots in a separate worktree based on that commit after approval. Separate the existing README draft first, then checkpoint Phase 1 correctness and privacy, Phase 2 domain and persistence, and Phase 3 database, adapter and auth with their tests and documentation. Compare every reconstructed tree against the saved phase copy, run checks at each boundary and review the staged diff for secrets. Tag reviewed milestones only with approval. Keep any push or deployment a separate decision. Temporary patch files are review aids and can expire.

## Next gate

Phase 4 should design consented guest import with inventory, destination confirmation, conflict review, idempotency and verified read-back. Add explicit pending, failed and retry states, coordinated multi-tab updates and offline recovery before broadening access. Before a hosted rollout review browser token handling, XSS protections, recovery abuse controls, session policy, audit logging, backup retention, data deletion, production email and deployment configuration. Review [Relay boundaries](relay-integration.md) separately. No integration or hosted rollout is implied.

## Verification record • December 22, 2026

Before editing, all 108 nonignored files matched the saved Phase 2 snapshot. The README draft retained Git blob 1da0e67c244878841fd2e739352031e2272370ad. The baseline was 91 Vitest and 14 Playwright passes. The final working tree adds 19 files and changes 13 relative to Phase 2. No changes were staged, committed, pushed or deployed.

| Local check | Result |
| --- | --- |
| Clean npm ci, lint, TypeScript including tests, production build, git diff --check | Passed. npm issued an advisory about fsevents install script approval. |
| Existing Vitest suite | 91 passed |
| Existing Chrome Playwright suite including axe | 14 passed |
| Disposable migration reset | Both migrations applied successfully, including a second reset after constraint changes |
| SQL transaction | Passed immutable keys, cross-account foreign key rejection, complete findings and Auth deletion cascade. Fixtures rolled back. |
| Live Supabase Vitest suite | 12 passed across seven table checks and five repository and lifecycle scenarios. Shared multi-instance contract ran during setup. |
| Account Chrome Playwright suite | 6 passed covering verification, recovery, restoration, guest isolation, switching, delayed cross-tab writes, failed validation, expiration, login axe scan, signed-in demo and sanitized document persistence |
| Total | 123 automated cases plus the SQL transaction |

The local Bridge containers were stopped after testing. The hosted GitHub Actions runner, real SMTP, real external AI, hosted Supabase, other browsers, real-world network outages and Relay execution were outside this verification. Transport rejection was simulated, expiration used a browser clock with refresh blocked, and the revocation test used a real signed-out session. The production bundle was checked for local endpoint and Supabase key markers. Tests do not constitute a production security review.
