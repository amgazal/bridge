# Phase 4 • Synchronization, migration and account lifecycle

## Checkpoint and scope

The [approved Phase 3 checkpoint](https://github.com/amgazal/bridge/tree/checkpoint/phases-1-3) is seven commits ahead of main at 5fa3cca. The README was committed separately. The 99, 108 and 127 files at the three phase boundaries matched the saved snapshots byte for byte. A local rerun passed all 123 cases and the SQL transaction. [GitHub Actions run 50974676376](https://github.com/amgazal/bridge/actions/runs/50974676376) passed on the checkpoint push. Phase 4 remains local and uncommitted.

| Commit | Contents |
| --- | --- |
| fb5bf70380d36d021e5cd26f0fa782fac16ed666 | Existing README draft |
| 37e82709bc05f24e6a96c975d8ef20beec5d1e30 | Phase 1 correctness and privacy |
| 6ca66116b468b44b2b349f745064d9d48d20216e | Phase 2 domain and persistence |
| b58cd9e84470e47a369a3eb54575dde69b650ebc | Schema and authorization |
| 3c08a32359308b6ed853c30bcad00a0b62b58cd0 | Authentication and account persistence |
| 5fffc3ea58e6796df158349fdf17eec5dd6cd154 | Database and session tests |
| f973e75c392c3eb8052ae716b08b66947a5d14ea | Phase 3 architecture and Relay proposal |

## Run locally

Follow the [Phase 3 setup and Docker warning](phase-3.md). Use synthetic fixtures only on an isolated network. Docker Desktop on the verification machine publishes development ports on all interfaces. Check bindings before using the app. The development inbox has no access control. Never share CLI status output.

```sh
npm ci
npm run db:start
npm run db:reset
npm run dev:local
```

**Reset deletes the local Bridge database and its test accounts.** Use it only for disposable fixtures. A new database applies the migrations on startup. For an existing local database that you need to keep, back it up first and apply pending migrations with the local CLI using `npx supabase migration up --local`. The destructive reset path is the one exercised by the regression suite.

Visit [Bridge](http://127.0.0.1:5173) and [Mailpit](http://127.0.0.1:57324). Account mode is local development only. The normal development server and production bundle keep the guest experience. No hosted credentials, external AI, Relay, or privileged client keys are needed.

## Data flow

1. The [guest transfer projection](../src/persistence/transfer.ts) reads the current validated personal record without writing it. A legacy or malformed record must go through the existing guest recovery path before it is eligible. A demo is never an import source. On shared devices, the guest profile summary is visible to the browser user. Guest records have no account ownership or access control.
2. [Account data controls](../src/auth/AccountData.tsx) show the destination email, summary of attempts, answers and document checks, replacement impact and export option. The user can skip. Upload requires a checked consent box and an explicit import action. Replacement is whole-account and irreversible once committed. There is no automatic union of separate profiles or attempts.
3. The guest revision identifies the import for this account. The client derives stable, destination-specific instance UUIDs for that revision, retains ordering, normalizes integer fields and rechecks the guest copy before upload. The repository validates the same allowlisted snapshot used by ordinary writes. Profile, internship and worksheet content remain personal information. Only sanitized document statuses and metadata can enter the projection.
4. The [migration](../supabase/migrations/20261222000300_sync.sql) moves the previous write function into a private schema, revokes client execution and wraps it in a single transaction. The wrapper checks the live owner, serializes per account, compares the revision and stores an operation receipt. A duplicate with the same content returns the committed token only while that version remains current. A different payload, operation type or superseding revision requires review. A previously imported guest revision cannot silently replace newer progress.
5. The client reads the account again and compares the full projected aggregate and returned revision. Removal becomes available only after a match. Removal requires another confirmation and checks the remote token and local copy again. Failure keeps the guest record. Local storage and PostgreSQL do not share a transaction. Another device can change account progress after the final read. Keeping the guest copy is the default.

## Editing, retries and conflicts

The [session writer](../src/state/progressSession.ts) holds one immutable request and one coalesced pending draft. It sends a request UUID with each save or clear. An ambiguous failure keeps the original key and payload for retry. Edits made during the failure wait behind it. Failed initial loading pauses editing. Clear invalidates queued edits and rotates the server token. A failed clear must be acknowledged or reviewed before newer writes can proceed.

The status area distinguishes pending, saving, saved, failed and conflict. Browser offline detection is advisory. Offline edits after a successful load stay in memory while the verified session remains valid. Reconnect triggers retry. If a request failed while online, use Retry. There is no service worker or offline cold start. Closing, refreshing, expiration, deletion or switching accounts can discard unsaved edits. Navigation warnings are best effort. Guest and demo behavior remain separate.

BroadcastChannel signals a change without sending any draft. The sender ignores its own messages. In another browser or on another device, signing in loads the latest committed version. Use **Check for changes** for an explicit read. Database revision checks protect writes even when broadcasts are unavailable. No continuous push or background polling is required.

On conflict, compare the sanitized versions. Confirm use of the saved account copy to discard the in-memory draft, or explicitly replace the reviewed version with this draft. The latter still checks the reviewed token. A third concurrent write can cause another conflict. Replacing incompatible internship or document revisions conservatively invalidates findings. No automatic field-level merge is performed. The editor cannot recover personal changes made only in a closed tab.

## Export, deletion and retention

* **Export saved progress** downloads a projected JSON file from a fresh account read. It excludes local drafts, guest data, raw letters, evidence, passwords and session tokens. It contains personal fields and IDs. Keep the file private and remove unwanted copies yourself.
* **Clear my data** during account mode erases progress while retaining the Auth identity and an empty revision root. **Sign out** leaves saved progress intact. Both preserve independent guest progress.
* **Delete account** requires explicit confirmation and the current password. The original live session requests a random two-minute challenge. A separate memory-only client signs in again. The trusted database operation validates the fresh session, account, password authentication method, challenge age, original session and issue order under lock. It deletes only auth.uid(). The browser cannot specify another target. No service-role credential is required. [Supabase session semantics](https://supabase.com/docs/guides/auth/sessions) make live session checks important because a signed token can outlast a session.
* The database cascades deletion to sessions, application tables, challenges and receipts. The current browser signs out and the account editor is discarded. An already open device can retain a rendered view until it revalidates, receives a denial or expires. Its old access and refresh credentials cannot recreate progress. Recovery, password changes and sign-out remain distinct operations.
* There is no history table for personal drafts. Receipts contain an owner, request UUID, payload fingerprint, revision token, operation class and timestamp. Ordinary receipts older than one day are pruned on the next write, so idle accounts can retain them longer. Import receipts persist until clear or account deletion. Expired challenges cannot be used and are replaced on the next attempt or removed with the original session or account.
* Raw offer text and model excerpts stay out of standard persistence and export. Users can still put sensitive information into free-text answers. Neither clear nor account deletion erases independent guest records, downloads, local developer backups, inbox messages, previously externalized data or provider logs. No production retention period has been configured. Before hosting, review database and Auth schema compatibility, email, abuse controls, backups, logs, XSS risk from SDK session storage, privacy notices and deletion handling.

## Manual acceptance checks

1. Complete a synthetic guest profile. Sign up with an example.test address and use the eight-digit Mailpit code. Verify that account progress starts empty. Choose Keep separate. Return to Account, review the destination and approve import. Verify the copy before removing anything.
2. Repeat with an existing account profile. Confirm that replacement requires approval. Export the existing version first. Inspect only synthetic JSON. Check that the guest profile remains available until separately removed.
3. Open two tabs on the same profile. Save different edits. Review both versions and test each resolution choice. Repeat with a second browser context to exercise server revision checks.
4. Disconnect after loading the profile. Submit an edit, observe Pending, reconnect, wait for Saved and reload. Simulate a dropped write response and retry. Confirm that signing out drops unsaved account state.
5. Check a fictional letter locally, export and inspect the file. Try an incorrect deletion password, then confirm with the correct one. Check that sign-in fails afterward and the guest profile remains.
6. Run the checks below. Use the installed Chrome channel if Chromium is unavailable. Stop the stack afterward.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run test:sql
npm run test:db
BRIDGE_BROWSER=chrome npm run test:e2e
BRIDGE_BROWSER=chrome npm run test:auth
npm run db:stop
```

## Proposed Phase 5

Follow the [Relay integration design](relay-integration.md). First verify the current SDK and API against an isolated development application. Build consent, scheduling preferences and a transactional Bridge outbox. Dispatch an opaque event via a server-only SDK with stable idempotency keys. Verify signed callbacks before deduplicating in a durable inbox. Recheck consent and account existence before delivery. Add cancellation, rescheduling, retry reconciliation, bounded telemetry and crash tests. Keep deployments and schemas independent. Defer document processing pending a separate consent, input retention and deletion design.

## Local verification record

The Phase 4 clean-install run passed lint, type checking, the production build, all three migrations on a disposable reset, the rolled-back SQL invariant transaction and 137 automated cases. The four suites passed with 95 unit tests, 15 local database cases, 14 guest browser scenarios and 13 account browser scenarios. This includes the previous 123 tests and 14 additions. Browser execution used Chrome. Axe checks covered the existing guest workflows, login and the account replacement screen. The local npm installation warned about the optional fsevents install script. No privileged key or local API endpoint marker was found in the production output.

| Gzipped Vite output | Approved Phase 3 | Phase 4 | Change |
| --- | ---: | ---: | ---: |
| Main JS | 133.28 kB | 135.60 kB | +2.32 kB |
| Account page chunk | 1.36 kB | 3.12 kB | +1.76 kB |
| CSS | 7.94 kB | 7.98 kB | +0.04 kB |
| HTML | 0.45 kB | 0.46 kB | +0.01 kB |

The account page is lazy. Each ordinary save still uses one transactional RPC, with extra server work for fingerprinting and receipts. Imports add read-back and optional cleanup verification. Bundle measurements describe build output only. No production latency, device fleet, throughput or database load benchmark was performed. Independent logins on the same local stack simulated separate devices. Chrome offline mode and interrupted HTTP responses simulated unreliable networks. Actual SMTP, hosted Supabase, hosted Phase 4 CI, other browser engines and Relay execution remain unverified.
