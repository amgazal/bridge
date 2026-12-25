import { report, classify } from '../operations.ts';

export function validOrigin(
  value: string | undefined,
  service: 'database' | 'relay',
): value is string {
  if (!value) return false;
  if (value === (service === 'database' ? 'http://127.0.0.1:57321' : 'http://127.0.0.1:8080'))
    return true;
  try {
    const url = new URL(value);
    return (
      url.origin === value &&
      url.protocol === 'https:' &&
      (service === 'relay' || /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname))
    );
  } catch {
    return false;
  }
}

export const privateFetch: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.any([AbortSignal.timeout(10000), ...(init?.signal ? [init.signal] : [])]),
  });

export async function health(env: Record<string, string | undefined>) {
  const {
    SUPABASE_URL: db,
    SUPABASE_SERVICE_ROLE_KEY: key,
    RELAY_URL: relay,
    RELAY_API_KEY: app,
    BRIDGE_RELAY_WEBHOOK_SECRET: signing,
  } = env;
  if (
    !validOrigin(db, 'database') ||
    !validOrigin(relay, 'relay') ||
    !key?.trim() ||
    !app?.trim() ||
    !signing ||
    signing.trim().length < 32
  ) {
    report('configuration', 'action');
    return false;
  }
  async function probe(service: 'database' | 'relay', url: string, init?: RequestInit) {
    try {
      const response = await privateFetch(url, init);
      await response.body?.cancel();
      report(service, response.ok ? 'healthy' : classify(response.status));
      return response.ok;
    } catch {
      report(service, 'temporary');
      return false;
    }
  }
  return (
    await Promise.all([
      probe('database', db + '/rest/v1/reminders?select=id&limit=0', {
        method: 'HEAD',
        headers: { apikey: key, Authorization: 'Bearer ' + key },
      }),
      probe('relay', relay + '/readyz'),
    ])
  ).every(Boolean);
}
