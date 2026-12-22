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

async function readBoundedBody(request: Request): Promise<Uint8Array | null> {
  const declared = request.headers.get('content-length');
  if (declared && Number(declared) > MAX_BODY_BYTES) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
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
  if (!secret || !url || !serviceKey) return response(503);

  const body = await readBoundedBody(request);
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
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const transport = inAppNotificationTransport(db);
    const outcome = await transport.deliver(
      verified.event,
      createHash('sha256').update(body).digest('hex'),
    );
    console.info(JSON.stringify({ event: 'reminder_webhook', outcome }));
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
