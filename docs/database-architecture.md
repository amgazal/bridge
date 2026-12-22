# Bridge data architecture for Phase 3

**Design proposal only.** Phase 2 uses browser storage. No hosted project, authentication, SQL, credentials, migration or remote connection is part of this change.

## Translate the implemented model

The starting points are [BridgeState and CptPreparation](../src/types/index.ts), the [workflow transitions](../src/domain/workflow.ts) and the [personal snapshot](../src/persistence/codec.ts). A definition describes a process. An instance identifies one student's independent attempt at that process. Only the CPT definition can own progress today. Keep definition content, prompts, guidance, authority descriptions, and the workflow engine in version-controlled application code.

```text
auth.users
    │ 1
    │ 0..1
profiles
    │ 1
    │ 0..many
workflow_instances ─── 0..many worksheet_answers
    │
    └── 1 cpt_preparation
             ├── 0..1 internship_details
             └── 0..1 document_analyses
                          └── 7 document_findings
```

A local profile UUID groups personal instances. During import the authenticated user becomes their owner. Never authorize a request by a local UUID, query parameter, profile field, or editable user metadata.

## Tables and keys

Use UUIDs for identity, UTC timestamps for events and SQL dates for calendar days. Use foreign keys with cascading deletion along the ownership tree. Index each foreign key used for lookup or deletion. Every application row carries an owner check.

| Table | Keys and relationships | Data and constraints |
| --- | --- | --- |
| profiles | id is the primary key and references auth.users.id | One record per account. University, immigration status, degree level, major, academic year, full-time semesters and expected graduation. Enforce known options, semesters 0–20 and valid dates. Store a nonnegative aggregate revision and updated_at. |
| workflow_instances | id primary key, owner_id references profiles.id, unique (owner_id, id) | definition_id currently restricted to cpt. is_selected identifies the current instance. A partial unique index on owner_id where is_selected limits selection to one. A null active workflow maps to no selected row. Do not create empty instances merely for browsing previews. |
| cpt_preparation | (owner_id, instance_id) primary key and composite foreign key to workflow_instances(owner_id, id) | reviewed_requirements boolean, document_revision and input_revision nonnegative integers. Create with the CPT instance. Use a unique key on the ownership pair plus both revisions for current result linkage. |
| internship_details | (owner_id, instance_id) primary key and composite foreign key to cpt_preparation | Employer, role, street, city, state, ZIP, dates, weekly hours, description and written-offer response. Retain ZIP as text. Follow existing validation, including end after start and hours 1–60. Represent an untouched form by an absent row. |
| worksheet_answers | (owner_id, instance_id, question_id) primary key, ownership pair references workflow_instances | One row per question with text answer and follow_up drawn from none, flagged or resolved. An absent row means unanswered with no flag. A flagged question can have an empty answer. A resolved question needs a definite answer. Enforce IDs and choice values from the versioned CPT worksheet. |
| document_analyses | (owner_id, instance_id) primary key, composite foreign key including both revisions to cpt_preparation | Only the current check. Source local or claude, analyzed_at, mismatch boolean and revision pair. Delete the old result before advancing either revision in the same transaction. |
| document_findings | (owner_id, instance_id, requirement_id) primary key, ownership pair references document_analyses | One status per each of the seven IDs in REQUIREMENT_IDS. Allow only present, missing or unclear. Reject incomplete sets at transaction end using a deferred constraint check that skips deleted analyses. |

For all composite references the owner is part of the foreign key. This prevents a child owned by one user from pointing to another user's parent. Keep IDs and ownership immutable on update. Use database defaults or trusted procedures for timestamps. If incomplete fields are permitted during import, normalize blanks to null, validate every populated value, and keep the workflow incomplete until the existing validators pass.

The mapping preserves the identity of inactive instances as well as the selected one. Reconstruct the in-memory selected CPT slot on read. A newly created local blank form can remain transient until the first meaningful edit. Values such as score, stage completion, uncertainty, next action and readiness are computed on read. An answer change clears any previous resolution. Resolving a discussion only records the student's follow-up. There are no fields for institutional approval or authorization.

## Authentication and authorization

Follow the platform guidance for [user data and cascading references](https://supabase.com/docs/guides/auth/managing-user-data), [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [session lifetime](https://supabase.com/docs/guides/auth/sessions).

1. Implement sign-up, verification, sign-in, refresh, sign-out and recovery in an isolated development environment. Restrict redirect URLs to the approved application origins. Verify the session before loading remote progress. Keep account data out of browser guest storage.
2. Enable RLS before granting access on every exposed application table. Deny anonymous table access and prevent anonymous users from executing account operations. Keep the existing local-only demo independent of login. Never ship privileged keys to the client.
3. Scope policies to the authenticated role. The owner predicate for profiles is `auth.uid() IS NOT NULL AND id = auth.uid()`. On all other application rows substitute `owner_id` for `id`. Apply it as follows.

| Operation | Predicate on existing row | Predicate on proposed row |
| --- | --- | --- |
| SELECT | USING owner predicate | — |
| INSERT | — | WITH CHECK owner predicate |
| UPDATE | USING owner predicate | WITH CHECK owner predicate |
| DELETE | USING owner predicate | — |

Limit grants separately from policies. For writes spanning multiple rows, prefer a single transaction through a narrowly scoped database operation. Restrict direct mutation grants for fields that require server enforcement. If privilege elevation is necessary, require explicit user and owner checks inside the operation, lock down the search path, qualify names, revoke public execution and test access independently. An elevated operation must enforce all constraints even if RLS would be bypassed. Avoid returning whether another account owns a requested identifier.

4. On session loss or account switch, invalidate callbacks, cancel requests, discard pending writes and in-memory document details, and detach the old repository. Construct a new session for the verified principal. Block remote writes until that identity is known. A user must never inherit the previous user's draft. The local demo must still work without identity.
5. Validate RLS with an anonymous client and two ordinary authenticated clients. Exercise every operation on every table, including attempts to reassign ownership, attach another owner's parent, select a foreign instance and bypass the write operation. Test revoked sessions, refresh, sign-out, failed account switching, cascade deletion and transaction rollback. Run these checks against disposable fixtures with no production access.

## Persistence and conflicts

The [repository contract](../src/persistence/repository.ts) supplies a sanitized snapshot and an expected revision. Phase 3 can translate the server revision to an opaque string. Maintain one aggregate revision per profile at first. A monotonically increasing revision is sufficient within a profile lifetime. If an account can clear progress and recreate a profile, issue a fresh generation UUID and include it in the token to avoid reusing old revisions.

- Load one consistent snapshot. Serialize concurrent writes by locking the user's root and comparing the expected generation and revision inside the transaction. Create only with an explicit create operation. A stale update must never fall through to an insert.
- Apply validated changes atomically, bump the revision once and return the committed token. Retry transient failures only with an idempotency key. On a mismatch, return conflict, preserve the draft and offer reload or explicit review. Do not automatically merge related internship and document revisions.
- Invalidate results and delete their findings when internship details or the document change. A completed check must match owner, instance, document revision and input revision. Client request ordering protects one editor. The server revision protects concurrent editors.
- Clearing progress cancels unsent edits, invalidates the generation and deletes all owned workflow data. Preserve an empty revision root for a continuing account or require explicit recreation. Acknowledgment requires server confirmation. If offline, show pending or failed deletion and prevent background recreation.

## Local import, retention and deletion

1. Keep guest records separate until a verified user deliberately chooses to import. Identify the destination account and show an inventory. Offer skip and retain-local choices. Reject demo data. Decode legacy storage locally and project a validated personal snapshot before any transmission.
2. Read the remote revision first. If both sides have progress, show conflicts and require a choice. Import all selected records transactionally with an idempotency key scoped to the authenticated user and local profile. Preserve stable instance IDs where safe. Remap collisions inside the transaction and update dependent keys consistently. Never transfer ownership of an existing row.
3. Confirm a read-back of IDs, statuses, follow-ups, selected instance and revision. Remove local personal records only after successful verification and explicit consent. On failure preserve the local copy and retry safely. A sign-in alone must never upload guest data.
4. Retain only current personal progress until user deletion. Keep at most the latest valid analysis. Do not persist raw letters, quotes, arbitrary model prose, detailed mismatch text, demo samples or application session secrets in these tables, logs or analytics. Free-text answers and addresses remain personal data. The separate external analysis path still requires explicit choice.
5. Distinguish clearing progress, signing out, and deleting the account. Require recent reauthentication for account deletion. A trusted backend must verify the principal and delete the auth user, cascade owned records, revoke sessions, and clear associated device state. Test the effect of still-valid access tokens and prevent recreation. Specify backup expiry, log retention and third-party processing terms before production use. Do not promise immediate deletion from historical backups or from prior external processing.

## Phase 3 release gate

Start with local schema migrations and a reproducible two-user authorization suite. Then add session lifecycle and an adapter tested against the same repository contract. Require migration dry runs, rollback tests, conflict simulation and account deletion verification before offering remote persistence. Production connection and rollout require separate approval.
