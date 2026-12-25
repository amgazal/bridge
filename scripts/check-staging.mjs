import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const canary = 'SYNTHETIC_PRIVATE_' + crypto.randomUUID();
const url = 'https://syntheticbridge.supabase.co';
const key = 'sb_publishable_synthetic';
const result = spawnSync('npm', ['run', 'build:staging'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    BRIDGE_STAGING_SUPABASE_URL: url,
    BRIDGE_STAGING_PUBLISHABLE_KEY: key,
    VITE_TEST_SECRET: canary,
    SUPABASE_SERVICE_ROLE_KEY: canary,
    RELAY_API_KEY: canary,
    ANTHROPIC_API_KEY: canary,
    BRIDGE_RELAY_WEBHOOK_SECRET: canary,
  },
});
if (result.status !== 0) throw Error('Staging build failed');
const output = readdirSync('dist-staging/assets')
  .map((file) => readFileSync('dist-staging/assets/' + file, 'utf8'))
  .join('');
if (
  !output.includes(url) ||
  !output.includes(key) ||
  output.includes(canary) ||
  !readFileSync('dist-staging/_headers', 'utf8').includes("connect-src 'self' " + url + ';')
) {
  throw Error('Staging isolation failed');
}
console.log('Staging policy and synthetic secret exclusion passed');
