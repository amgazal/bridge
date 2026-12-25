import { validOrigin, privateFetch } from '../../src/server/health.ts';
import { report } from '../../src/operations.ts';
import { readBoundedBody } from './shared/body.ts';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Config } from '@netlify/functions';
import { inAppNotificationTransport } from '../../src/server/reminders/notification-transport.ts';
import { verifyReminderWebhook } from './shared/relay-webhook.ts';

const MAX_BODY_BYTES = 1024 * 1024;

function response(status: number): Response {
  return new Response(null, {
    status,
    headers: { 'cache-control': 'no-store', 'content-length': '0' },
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return response(405);
  if (
    !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') ?? '')
  )
    return response(415);
  const secret = process.env.BRIDGE_RELAY_WEBHOOK_SECRET;
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (
    !secret ||
    secret.trim().length < 32 ||
    !validOrigin(url, 'database') ||
    !serviceKey?.trim()
  ) {
    report('configuration', 'action');
    return response(503);
  }

  const body = await readBoundedBody(request, MAX_BODY_BYTES).catch(() => null);
  if (!body) return response(413);
  const verified = verifyReminderWebhook(body, request.headers, secret);
  if (!verified.ok) {
    console.warn(
      JSON.stringify({ event: 'reminder_webhook', outcome: 'rejected', status: verified.status }),
    );
    return response(verified.status);
  }

  try {
    const db = createClient(url, serviceKey, {
      global: { fetch: privateFetch },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const transport = inAppNotificationTransport(db);
    const outcome = await transport.deliver(
      verified.event,
      createHash('sha256').update(body).digest('hex'),
    );
    console.info(
      JSON.stringify({ event: 'reminder_webhook', outcome, id: verified.event.eventId }),
    );
    if (outcome === 'deferred') return response(503);
    if (outcome === 'conflict') return response(409);
    return response(204);
  } catch {
    console.error(
      JSON.stringify({ event: 'reminder_webhook_processing_failed', category: 'database' }),
    );
    return response(503);
  }
}

export const config: Config = { path: '/api/relay-reminder-webhook' };
