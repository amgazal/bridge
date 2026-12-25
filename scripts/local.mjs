import { spawnSync } from 'node:child_process';

import { requireLocalEngine, checkBindings } from './isolation.mjs';
requireLocalEngine();
checkBindings();
if (process.argv[2] === 'reset') {
  if (process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted')
    throw Error('Reset restricted to disposable hosted CI.');
  const reset = spawnSync(
    'supabase',
    ['db', 'reset', '--network-id', 'bridge_phase3_loopback', '--local', '--no-seed'],
    { stdio: 'ignore' },
  );
  if (reset.status !== 0) throw Error('Migration replay failed.');
  checkBindings();
  process.exit(0);
}

const status = spawnSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' });
if (status.status !== 0) throw Error('Start the local Bridge database first.');
const { API_URL, PUBLISHABLE_KEY, SERVICE_ROLE_KEY } = JSON.parse(status.stdout);
if (
  API_URL !== 'http://127.0.0.1:57321' ||
  !PUBLISHABLE_KEY?.startsWith('sb_publishable_') ||
  (process.argv[2] === 'db' && !SERVICE_ROLE_KEY)
)
  throw Error('Expected local Bridge with a publishable key.');
const commands = {
  dev: ['vite', '--host', '127.0.0.1', '--strictPort'],
  db: ['vitest', 'run', 'tests/local'],
  auth: ['playwright', 'test', '--config', 'tests/auth/playwright.config.ts'],
};
const [command, ...args] = commands[process.argv[2]];
const result = spawnSync(command, [...args, ...process.argv.slice(3)], {
  stdio: 'inherit',
  env: {
    // Browser processes inherit only their runtime settings and the publishable key.
    ...Object.fromEntries(
      Object.entries(process.env).filter(([name]) =>
        /^(PATH|HOME|SHELL|LANG|CI|TERM|TMPDIR|USER|BRIDGE_BROWSER|PLAYWRIGHT_BROWSERS_PATH|DISPLAY|XDG_RUNTIME_DIR)$/.test(
          name,
        ),
      ),
    ),
    ...(process.argv[2] === 'db'
      ? {
          SUPABASE_URL: API_URL,
          SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_KEY,
          BRIDGE_RELAY_CI: process.env.BRIDGE_RELAY_CI,
        }
      : {}),
    BRIDGE_LOCAL_PUBLIC_KEY: PUBLISHABLE_KEY,
    ANTHROPIC_API_KEY: '',
  },
});
process.exitCode = result.status ?? 1;
