# Bridge and Relay integration proposal

Phase 3 includes no integration, SDK installation, schemas, credentials or provisioned applications. The following design uses the Relay default branch documentation inspected on December 22, 2026. Recheck the pinned release and run compatibility tests before adoption.

## Current capabilities

* Relay's [HTTP API](https://github.com/amgazal/relay-queue/blob/main/docs/API.md) accepts one-off jobs with a relative delay of 0–31,536,000 seconds. Jobs have application-scoped idempotency keys. Queued jobs can be cancelled. A running job retains its claim. Manual retry of a dead job increases its attempt budget. UTC cron schedules are separate resources. Repeating a schedule POST creates another schedule, and disabling a schedule leaves previously queued jobs intact.
* The [private Node 22+ SDK](https://github.com/amgazal/relay-queue/blob/main/packages/relay-sdk/README.md) ships as an unpublished ESM tarball. It documents submit, get, list, cancel and retry, one HTTP request per call, AbortSignal support and a five-second default deadline. No SDK schedule methods or in-place job rescheduling are documented. Review and pin a release and its integrity in the future Bridge server only.
* The [application guide](https://github.com/amgazal/relay-queue/blob/main/docs/APPLICATIONS.md) describes distinct credentials, destination aliases, per-application admission and shared workers. Queue names route workloads. Workers and their database are trusted across applications. The documented allowlist includes webhook.deliver and demonstration handlers. Neither email delivery nor student document processing is a built-in handler.
* Follow the [webhook contract](https://github.com/amgazal/relay-queue/blob/main/docs/WEBHOOKS.md) and [operations guide](https://github.com/amgazal/relay-queue/blob/main/docs/OBSERVABILITY.md). These observations are documentation-based. No Relay endpoint was contacted or tested.

## Proposed reminder lifecycle

1. Keep both repositories, migrations, deployments and databases independent. Provision one Relay application per Bridge environment, separate signing secrets, a worker-configured HTTPS destination alias and a served queue. Only the Bridge backend holds its scoped API credential. No browser access, shared tables, shared database credentials or service-role tokens in Relay.
2. Obtain opt-in per channel and purpose. Show the user the reminder text, timezone, local delivery time and cancellation control. Store consent version, intended UTC instant, zone, current workflow revision and delivery preferences in Bridge. Handle daylight-saving ambiguity explicitly. Never infer deadlines or employment authorization.
3. Write a Bridge outbox record in the same transaction as a reminder change. A separate dispatcher claims due outbox rows, validates consent again and submits a webhook.deliver job. Use a bounded scheduling horizon with a stable, persisted request including delay_seconds. Beyond the horizon keep the reminder in Bridge. Record job ID, event UUID and generation. Relay delay is relative to admission. Recheck the due instant in Bridge and suppress early or obsolete effects.
4. Use a random event UUID per reminder version as the submission key. On ambiguous timeouts or malformed success, repeat the identical request with the same key and application. Reconcile with get when an ID is known. Handle rate limits with bounded backoff and jitter, and quarantine permanent errors for operator review. Rescheduling atomically supersedes the original event in Bridge, creates a new event and requests cancellation of the old job. Revocation and deletion immediately invalidate pending delivery in Bridge. Cancellation races and previously delivered messages cannot be undone.
5. The receiver checks the signature before parsing or looking up any student data. Bound the body, reject duplicate or malformed headers, require a timestamp within five minutes using synchronized clocks, and verify X-Relay-Signature with the destination secret and a constant-time HMAC-SHA256 comparison over X-Relay-Timestamp, a dot, X-Relay-Event-ID, a dot and the unchanged raw bytes. Match the signed ID to the parsed event and strictly validate its shape and allowed type. Reject replay effects using a durable unique inbox key scoped to environment and event ID. Verify clock and key rotation behavior in staging.
6. In one Bridge transaction deduplicate, check ownership, consent, version, due time and deletion state, then enqueue the actual notification or record a suppressed outcome. Return 2xx after commit, including for valid duplicates and obsolete events. Network failures, 408, 429 and 5xx can cause retries and eventual dead jobs. Recheck consent before sending. Have the delivery provider deduplicate by event ID and reconcile uncertain acceptance. Webhook success alone cannot prove email delivery.
7. Monitor outbox lag, oldest overdue reminder, attempts, dead jobs, rejected signatures, duplicate suppression, provider outcomes and cancellation races. Keep metrics private. Correlate with opaque IDs and bounded error categories, without bodies, personal labels or credentials. Limit inbox/outbox retention with a deduplication horizon covering retries and operator replays. Test worker crashes, duplicate callbacks, skew, lost acknowledgments, late cancellation, revoked consent, tenant isolation, poison messages and provider outages before enabling notifications.

## Persistent payload boundary

Only the following shape would be allowed. The alias is illustrative and the UUID is synthetic. The ID maps to purpose and current state in Bridge. It grants no access by itself.

```json
{
  "destination": "bridge-dev",
  "event_id": "abb7d38d-5794-4b77-9029-47f709e94598",
  "event_type": "bridge.reminder.due",
  "data": {}
}
```

Exclude user IDs, email, names, dates from student records, school, employer, immigration information, worksheet answers, free text, raw documents, excerpts, model output, signed URLs, access tokens and credentials from payloads, keys, queue names, logs, traces and errors. Scheduling metadata is still observable to Relay. Review retention and privacy before adoption.

Keep document checks local or explicitly user-initiated as today. Durable retries cannot recover a letter discarded after a session. A future asynchronous check would require a separate, consented Bridge-side temporary input design with encryption, strict expiry, access and deletion controls, revocation and revision checks. Relay could signal an opaque event only. If the temporary input is gone, stop and ask for resubmission. Do not implement background document processing until those conditions are satisfied.
