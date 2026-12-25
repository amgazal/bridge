import { validOrigin, privateFetch } from '../src/server/health.ts';
import { createClient } from '@supabase/supabase-js';
import { RelayClient } from '@amgazal/relay-sdk';
import { dispatchReminderBatch } from '../src/server/reminders/dispatcher.ts';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const relayUrl = process.env.RELAY_URL;
const relayKey = process.env.RELAY_API_KEY;

if (
  !validOrigin(supabaseUrl, 'database') ||
  !serviceKey?.trim() ||
  !validOrigin(relayUrl, 'relay') ||
  !relayKey?.trim()
) {
  console.error(
    JSON.stringify({
      event: 'reminder_dispatch_configuration_error',
      required: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'RELAY_URL', 'RELAY_API_KEY'],
    }),
  );
  process.exitCode = 2;
} else {
  try {
    const database = createClient(supabaseUrl, serviceKey, {
      global: { fetch: privateFetch },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const relay = new RelayClient({ baseUrl: relayUrl, apiKey: relayKey });
    const result = await dispatchReminderBatch(database, relay);
    if (result.failed) process.exitCode = 1;
  } catch {
    console.error(JSON.stringify({ event: 'reminder_dispatch_failed', category: 'batch' }));
    process.exitCode = 1;
  }
}
