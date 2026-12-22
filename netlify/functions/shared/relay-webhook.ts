import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ReminderWebhook } from '../../../src/server/reminders/types.ts';

const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SIGNATURE = /^sha256=([0-9a-f]{64})$/;
const TIMESTAMP = /^(0|[1-9][0-9]{0,10})$/;

export type WebhookVerification =
  { ok: true; event: ReminderWebhook } | { ok: false; status: 400 | 401 };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function verifyReminderWebhook(
  body: Uint8Array,
  headers: Headers,
  secret: string,
  nowMs = Date.now(),
): WebhookVerification {
  const eventId = headers.get('x-relay-event-id') ?? '';
  const timestampText = headers.get('x-relay-timestamp') ?? '';
  const signature = headers.get('x-relay-signature') ?? '';
  const timestamp = TIMESTAMP.test(timestampText) ? Number(timestampText) : Number.NaN;
  if (
    !EVENT_ID.test(eventId) ||
    !Number.isSafeInteger(timestamp) ||
    Math.abs(Math.floor(nowMs / 1000) - timestamp) > 300 ||
    new TextEncoder().encode(secret).byteLength < 32
  ) {
    return { ok: false, status: 401 };
  }

  const match = SIGNATURE.exec(signature);
  if (!match) return { ok: false, status: 401 };
  const expected = createHmac('sha256', secret)
    .update(timestampText + '.' + eventId + '.')
    .update(body)
    .digest();
  const supplied = Buffer.from(match[1], 'hex');
  if (!timingSafeEqual(expected, supplied)) return { ok: false, status: 401 };

  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    return { ok: false, status: 400 };
  }
  if (!isRecord(value) || Object.keys(value).sort().join(',') !== 'data,event_id,event_type') {
    return { ok: false, status: 400 };
  }
  if (
    value.event_id !== eventId ||
    value.event_type !== 'bridge.reminder.due.v1' ||
    !isRecord(value.data) ||
    Object.keys(value.data).join(',') !== 'contract_version' ||
    value.data.contract_version !== 1
  ) {
    return { ok: false, status: 400 };
  }
  return { ok: true, event: { eventId, eventType: 'bridge.reminder.due.v1' } };
}
