// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { headers, publicConfig } from '../../scripts/build-policy';
import { report, classify } from '../../src/operations';
import { health, validOrigin } from '../../src/server/health';
import analyze from '../../netlify/functions/analyze-offer-letter.mts';
import webhook from '../../netlify/functions/relay-reminder-webhook.mts';

const privateValue = 'synthetic-person@example.test ' + 'X'.repeat(50);
const env = {
  SUPABASE_URL: 'https://synthetic.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: privateValue,
  RELAY_URL: 'https://relay.example.test',
  RELAY_API_KEY: privateValue,
  BRIDGE_RELAY_WEBHOOK_SECRET: privateValue,
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('rejects private keys, URL injection and incomplete staging configuration', () => {
  const config = {
    BRIDGE_STAGING_SUPABASE_URL: env.SUPABASE_URL,
    BRIDGE_STAGING_PUBLISHABLE_KEY: 'sb_publishable_example',
  };
  for (const invalid of [
    {},
    { ...config, BRIDGE_STAGING_PUBLISHABLE_KEY: 'sb_secret_example' },
    { ...config, BRIDGE_STAGING_SUPABASE_URL: env.SUPABASE_URL + '/path' },
  ])
    expect(() => publicConfig('staging', false, invalid)).toThrow();
  expect(
    publicConfig('production', false, {
      ...config,
      BRIDGE_LOCAL_PUBLIC_KEY: 'sb_publishable_example',
    }),
  ).toEqual({ url: '', key: '' });
  expect(publicConfig('staging', false, config).url).toBe(env.SUPABASE_URL);
});
it('restricts the static app to same-origin scripts and explicit API destinations', () => {
  const result = headers('');
  for (const rule of [
    "script-src 'self';",
    "frame-ancestors 'none'",
    "connect-src 'self';",
    'no-referrer',
    'nosniff',
    'camera=()',
  ])
    expect(result).toContain(rule);
  expect(headers(env.SUPABASE_URL)).toContain("connect-src 'self' " + env.SUPABASE_URL + ';');
});
it('rejects insecure, redirected and ambiguous service origins', () => {
  for (const url of [
    'http://example.test',
    'https://key@example.test',
    'https://example.test/path',
    'http://127.0.0.1:9999',
    'https://example.test?secret',
  ])
    expect(validOrigin(url, 'relay')).toBe(false);
  expect(validOrigin('https://synthetic.supabase.co.example.test', 'database')).toBe(false);
  expect(validOrigin('http://127.0.0.1:57321', 'database')).toBe(true);
});
it('fails closed before contacting invalid services', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect(await health({ ...env, SUPABASE_URL: 'http://remote.test' })).toBe(false);
  expect(await health({ ...env, BRIDGE_RELAY_WEBHOOK_SECRET: 'short' })).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
it('checks readiness without following redirects, retrieving rows or sharing credentials with Relay', async () => {
  const fetch = vi.fn().mockImplementation(async () => new Response(null, { status: 200 }));
  vi.stubGlobal('fetch', fetch);
  expect(await health(env)).toBe(true);
  expect(fetch.mock.calls[0][0]).toContain('limit=0');
  expect(fetch.mock.calls[0][1]).toMatchObject({ method: 'HEAD', redirect: 'error' });
  expect(fetch.mock.calls[1][0]).toBe(env.RELAY_URL + '/readyz');
  expect(JSON.stringify(fetch.mock.calls[1])).not.toContain(privateValue);
});
it('records only categories and independent IDs on database and Relay failures', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(Error(privateValue))
      .mockResolvedValueOnce(new Response(privateValue, { status: 403 })),
  );
  expect(await health(env)).toBe(false);
  report(privateValue as 'session', 'temporary');
  report('sync', privateValue as 'action');
  const records = warn.mock.calls.map(([line]) => JSON.parse(line));
  expect(records).toMatchObject([
    { event: 'database', outcome: 'temporary' },
    { event: 'relay', outcome: 'action' },
  ]);
  expect(records[0].id).not.toBe(records[1].id);
  expect(JSON.stringify(records)).not.toContain(privateValue);
  expect([400, 401, 409, 429, 503].map(classify)).toEqual([
    'permanent',
    'action',
    'action',
    'temporary',
    'temporary',
  ]);
});
it('rejects simple form submissions without logging or echoing documents', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubEnv('ANTHROPIC_API_KEY', privateValue);
  const res = await analyze(
    new Request('https://bridge.example.test/api/analyze-offer-letter', {
      method: 'POST',
      body: JSON.stringify({ letterText: privateValue }),
    }),
  );
  expect(res.status).toBe(415);
  expect(res.headers.get('x-request-id')).toBe(JSON.parse(warn.mock.calls[0][0]).id);
  expect(JSON.stringify(warn.mock.calls) + (await res.text())).not.toContain(privateValue);
});
it('blocks insecure webhook database configuration before any request', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  vi.stubEnv('SUPABASE_URL', 'http://remote.test');
  const response = await webhook(
    new Request('https://bridge.example.test/api/relay-reminder-webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: privateValue,
    }),
  );
  expect(response.status).toBe(503);
  expect(await response.text()).toBe('');
  expect(fetch).not.toHaveBeenCalled();
});
