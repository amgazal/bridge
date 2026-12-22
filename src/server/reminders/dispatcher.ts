import { RelayClient, RelayError, type JobStatus } from '@amgazal/relay-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

const ClaimSchema = z.object({
  event_id: z.string().uuid(),
  action: z.enum(['submit', 'cancel', 'reconcile']),
  lease_token: z.string().uuid(),
  delay_seconds: z.number().int().nonnegative().nullable(),
  relay_job_id: z.string().uuid().nullable(),
  attempts: z.number().int().nonnegative(),
});

type Claim = z.infer<typeof ClaimSchema>;
type RpcClient = Pick<SupabaseClient, 'rpc'>;
type Logger = (record: Record<string, string | number>) => void;

const MAX_RETRY_SECONDS = 3600;

function retryDelay(attempt: number): number {
  return Math.min(MAX_RETRY_SECONDS, 5 * 2 ** Math.min(Math.max(attempt - 1, 0), 10));
}

function errorCategory(error: unknown): string {
  return error instanceof RelayError && !['cancelled', 'configuration'].includes(error.kind)
    ? error.kind
    : 'internal';
}

function isPermanent(error: unknown): boolean {
  return (
    error instanceof RelayError &&
    [
      'authentication',
      'authorization',
      'validation',
      'conflict',
      'missing',
      'configuration',
    ].includes(error.kind)
  );
}

async function rpc(
  client: RpcClient,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const { data, error } = await client.rpc(name, args);
  if (data === 'lease_lost') throw new Error('Reminder lease lost');
  if (error) throw new Error(`Reminder dispatcher database operation failed: ${name}`);
  return data;
}

export async function dispatchReminderBatch(
  database: RpcClient,
  relay: RelayClient,
  log: Logger = (record) => console.log(JSON.stringify(record)),
): Promise<{
  claimed: number;
  submitted: number;
  cancelled: number;
  reconciled: number;
  failed: number;
  durationMs: number;
}> {
  const started = Date.now();
  const raw = await rpc(database, 'bridge_reminder_claim', {
    limit_rows: 8,
    lease_seconds: 120,
  });
  const claims = z.array(ClaimSchema).parse(raw);
  const totals = {
    claimed: claims.length,
    submitted: 0,
    cancelled: 0,
    reconciled: 0,
    failed: 0,
    durationMs: 0,
  };

  for (const claim of claims) {
    try {
      await processClaim(database, relay, claim);
      if (claim.action === 'submit') totals.submitted++;
      else if (claim.action === 'cancel') totals.cancelled++;
      else totals.reconciled++;
      log({
        event: 'reminder_dispatch',
        operation: claim.action,
        outcome: 'success',
        event_id: claim.event_id,
      });
    } catch (error) {
      totals.failed++;
      log({
        event: 'reminder_dispatch',
        operation: claim.action,
        outcome: 'failure',
        category: errorCategory(error),
        event_id: claim.event_id,
      });
    }
  }

  totals.durationMs = Date.now() - started;
  log({ event: 'reminder_dispatch_metrics', ...totals });
  return totals;
}

async function processClaim(database: RpcClient, relay: RelayClient, claim: Claim): Promise<void> {
  if (claim.action === 'submit') {
    try {
      const job = await relay.submit({
        type: 'webhook.deliver',
        queue: 'default',
        payload: {
          destination: 'reminder-events',
          event_id: claim.event_id,
          event_type: 'bridge.reminder.due.v1',
          data: { contract_version: 1 },
        },
        delay_seconds: claim.delay_seconds ?? 0,
        max_attempts: 5,
        idempotency_key: `bridge-reminder:${claim.event_id}:v1`,
      });
      await rpc(database, 'bridge_reminder_submission_succeeded', {
        event_id: claim.event_id,
        lease_token: claim.lease_token,
        relay_job_id: job.id,
      });
    } catch (error) {
      await rpc(database, 'bridge_reminder_submission_failed', {
        event_id: claim.event_id,
        lease_token: claim.lease_token,
        error_category: errorCategory(error),
        retry_seconds: retryDelay(claim.attempts),
        permanent: isPermanent(error),
      });
      throw error;
    }
    return;
  }

  if (claim.action === 'cancel') {
    if (!claim.relay_job_id) throw new Error('Cancellation claim has no Relay job ID');
    try {
      // A previous cancellation may have committed just before the response was lost.
      let job;
      try {
        job = await relay.cancel(claim.relay_job_id);
      } catch (error) {
        if (!(error instanceof RelayError) || error.kind !== 'conflict') throw error;
        job = await relay.get(claim.relay_job_id);
      }
      if (job.status !== 'cancelled') throw new RelayError('conflict');
      await rpc(database, 'bridge_reminder_cancel_succeeded', {
        event_id: claim.event_id,
        lease_token: claim.lease_token,
      });
    } catch (error) {
      await rpc(database, 'bridge_reminder_cancel_failed', {
        event_id: claim.event_id,
        lease_token: claim.lease_token,
        error_category: errorCategory(error),
        retry_seconds: retryDelay(claim.attempts),
        permanent: isPermanent(error),
      });
      throw error;
    }
    return;
  }

  if (!claim.relay_job_id) {
    throw new Error('Reconciliation claim has no Relay job ID');
  }
  let status: JobStatus | 'missing';
  try {
    status = (await relay.get(claim.relay_job_id)).status;
  } catch (error) {
    if (error instanceof RelayError && error.kind === 'missing') status = 'missing';
    else {
      await rpc(database, 'bridge_reminder_reconciled', {
        event_id: claim.event_id,
        lease_token: claim.lease_token,
        relay_status: 'queued',
      });
      throw error;
    }
  }
  const final = await rpc(database, 'bridge_reminder_reconciled', {
    event_id: claim.event_id,
    lease_token: claim.lease_token,
    relay_status: status,
  });
  if (final === 'failed' || final === 'cancelled') throw new Error('Reminder delivery incomplete');
}
