# Phase 2 · Domain architecture and persistence boundaries

## Outcome

Bridge keeps its Cornell F-1 pilot, guest use, explicit external processing and in-memory demo. The application now has independently identifiable preparation instances, explicit discussion resolution, version-aware analysis and two interchangeable local repositories. There is no remote service, auth flow or database in this phase.

## Architecture

### Phase 1

```text
Pages → BridgeContext → BridgeProvider → storage helpers → localStorage v4
          ↓                   ↓
       CPT engine       session changes, saves and deletion
```

### Phase 2

```text
Pages → BridgeContext → BridgeProvider (React subscription)
                             ↓
                      createBridge actions → domain transitions → CPT engine reads
                             ↓
                       progressSession
                             ↓
                   personalSnapshot projection
                             ↓
                     ProgressRepository
                      ↙             ↘
          browser storage           memory map
                      ↘             ↙
                   shared v5 validation
```

The [domain contracts](../src/types/index.ts) keep existing profile and internship form values. A local profile UUID owns each instance through ownerId. Each instance has a distinct instanceId and a definitionId. The latter links to static catalog data. Only CPT is admitted. The current CPT slot and inactive collection avoid keeping two copies of the same instance. [Selection](../src/domain/workflow.ts) keeps other progress isolated. There is no multi-instance selector in the interface. New definition types would need an engine, a typed progress variant and a validated storage mapping before activation.

The [question model](../src/domain/workflow.ts) separates response (unanswered, answered, uncertain) from follow-up (none, flagged, resolved). Only a flagged question with a definite answer can be explicitly resolved. Unchecking a flag simply removes the flag. Changing an answer clears its resolution. Reporting a discussion as resolved records the student's action only. The four preparation stages remain independent of university decisions and employment.

Each analysis is bound to the document and internship input revisions of its instance. A draft is a revision until checked. Editing a checked letter or changing saved internship inputs invalidates its check. Re-saving unchanged internship values preserves it. [Actions](../src/state/createBridge.ts) also capture session identity, instance identity and request order. The engine, dashboard, document page and persistence projection ignore mismatched results.

## Repository contract and migration

[ProgressRepository](../src/persistence/repository.ts) loads a state and revision, saves a projected snapshot conditional on the expected revision, clears personal records and optionally reports external clears. Operations can return a result immediately or as a promise. Errors distinguish invalid, unsupported, unavailable and conflicting records. [The session](../src/state/progressSession.ts) serializes saves, keeps the latest unsent edit, fences late completions and orders deletion after an in-flight write. A clear changes the session immediately. A persistence failure is visible. The UI must mount a fresh provider for a different repository or future authenticated principal.

Version 5 is necessary for instance ownership, resolution history, document and input revisions, and an opaque write token. The [codec](../src/persistence/codec.ts) reads the stable key `bridge.state`, then `bridge.state.v2` or `bridge.state.v1` if newer records are absent. Only one source is imported.

| Source | Handling |
| --- | --- |
| v1 | Translate the flat preparation fields. |
| v2 and v3 | Recover nested preparation fields. |
| v1 through v3 documents | Drop text, excerpts and legacy analysis. Recheck the document. |
| v4 | Preserve valid personal statuses, source, check time and mismatch indicator, derive the score and bind the result to revision zero. |
| v5 | Restore valid distinct instances of the owner. Drop stale or invalid results and invalid question data. Avoid rotating tokens on unchanged reads. |
| Unknown newer versions | Refuse normal reads and writes. Leave the stored data intact. |
| Unreadable records | Recover valid fields where possible. An unreadable root or old demo payload is removed rather than merged with older personal data. |

Legacy keys are removed following a successful rewrite. A failed rewrite keeps the old source for a retry. Explicit clearing attempts every known key and leaves unrelated keys alone. Only approved fields are projected before saving. Personal profile, internship and worksheet inputs remain readable on this browser profile. Never enter sensitive document text into those fields. Full letters, excerpts, detailed comparison notes, model prose and demo sessions remain outside the snapshot. External checking still requires a separate button.

A stale browser tab receives a conflict when its saved token no longer matches. Deletion propagates to other open tabs. Browser read/check/write operations are separate calls, so this is best-effort conflict detection. It cannot guarantee atomic writes across truly simultaneous tabs. A remote implementation must compare revisions and commit changes transactionally.

## Verification and reproducibility

The starting tree contained 99 non-ignored files on main at 5fa3cca, including 31 modified tracked files (one prior README draft) and 10 untracked files. Its SHA-256 manifest digest was `f36d084f6469e45b76095f042adc33c1b4f1a150cc9141919b141277c88cbd20`. To reproduce the digest, hash the concatenation in sorted relative-path order of each path, a space, the lowercase SHA-256 of the file bytes and a newline. The Phase 1 source snapshot was compared by content, including the untracked tests. No original regression test was edited.

Use Node 24 and npm. Run the following commands from the repository root.

```sh
npm ci --no-audit --no-fund
npm run lint
npm run typecheck
npm test
BRIDGE_BROWSER=chrome npm run test:e2e
npm run build
git diff --check
```

For the default browser instead, run `npx playwright install chromium` and `npm run test:e2e`. Browser tests start their own local server and explicitly disable the provider key.

| Measurement | Phase 1 rerun | Phase 2 |
| --- | ---: | ---: |
| Vitest | 59 | 91 |
| Playwright | 12 | 14 |
| Total passing | 71 | 105 |
| JavaScript KB gzip | 128.83 | 132.97 |
| CSS KB gzip | 7.88 | 7.88 |
| HTML KB gzip | 0.45 | 0.45 |

All checks passed with synthetic data. Lint reported zero errors and warnings. The original axe scans and the open help dialog scan reported no violations. These checks cover local Chrome, selected UI states and mocked provider behavior. They do not verify all assistive technologies, live AI, hosted services or runtime performance.

## Manual review

1. Start `npm run dev` in a fresh browser profile. Use only fictional Cornell F-1 and internship information.
2. Enter a worksheet answer, open Need help, flag it and mark the discussion resolved. Reload, verify the badge, then edit the answer to “not sure”. The badge should change to Uncertain.
3. Check a fictional letter locally. Inspect the stored version, owner and instance IDs, revision pair and seven statuses. Reload. The score survives without letter text. Change the internship and verify the score disappears.
4. Open the worksheet in two tabs. Edit one, then edit the older copy. Expect a conflict warning in the older tab. Reload and verify the first edit survived. Enter the demo in the second tab and clear personal data in the first. The second tab should leave the demo.
5. Use the automated repository fixtures to inspect migrations without exposing personal data. Run `npm test -- -t "migrates v4"`.

## Phase 2 file inventory

Created the two documents in this directory for Phase 2, `src/domain/workflow.ts`, `src/persistence/{codec,repository}.ts`, `src/state/{createBridge,progressSession}.ts`, `tests/browser/lifecycle.spec.ts` and `tests/unit/{lifecycle,repository}.test.ts`.

Modified three components (AppShell, GuidedForm and HelpDrawer), demoScenario, CptPrepPage, DashboardPage, OfferCheckerPage, BridgeContext, BridgeProvider, initialState, the domain type index and the CPT engine and progress helpers. Retired `src/utils/storage.ts` in favor of the codec and adapters. No change to dependencies, CI, provider functions, hosting configuration, guidance definitions or README.

## Phase 3 proposal

See [Database architecture](database-architecture.md) for the key structure, constraints, per-operation ownership policies, session requirements, retention, import and conflict handling. Start with disposable local schema and authorization tests. Then validate account isolation, implement the remote adapter against the shared contracts, and test opt-in import and deletion. Hosted rollout remains a separate decision.
