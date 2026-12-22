import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReminderWebhook } from './types';

export type DeliveryOutcome = 'delivered' | 'suppressed' | 'duplicate' | 'deferred' | 'conflict';

export interface NotificationTransport {
  deliver(event: ReminderWebhook, bodyHash: string): Promise<DeliveryOutcome>;
}

export function inAppNotificationTransport(client: SupabaseClient): NotificationTransport {
  return {
    async deliver(event, bodyHash) {
      const { data, error } = await client.rpc('bridge_process_reminder_event', {
        event_id: event.eventId,
        event_type: event.eventType,
        contract_version: 1,
        body_hash: bodyHash,
      });
      if (error || data === null || typeof data !== 'object' || !('outcome' in data)) {
        throw new Error('Reminder notification transaction failed');
      }
      const outcome = data.outcome;
      if (
        outcome !== 'delivered' &&
        outcome !== 'suppressed' &&
        outcome !== 'duplicate' &&
        outcome !== 'deferred' &&
        outcome !== 'conflict'
      ) {
        throw new Error('Reminder notification transaction returned an invalid outcome');
      }
      return outcome;
    },
  };
}
