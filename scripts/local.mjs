import { spawnSync } from 'node:child_process';

const status = spawnSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' });
if (status.status !== 0) throw Error('Start the local Bridge database first.');
const { API_URL, PUBLISHABLE_KEY } = JSON.parse(status.stdout);
if (API_URL !== 'http://127.0.0.1:57321' || !PUBLISHABLE_KEY?.startsWith('sb_publishable_'))
  throw Error('Expected local Bridge with a publishable key.');
const commands = {
  dev: ['vite', '--host', '127.0.0.1', '--strictPort'],
  db: ['vitest', 'run', 'tests/local'],
  auth: ['playwright', 'test', '--config', 'tests/auth/playwright.config.ts'],
};
const [command, ...args] = commands[process.argv[2]];
const result = spawnSync(command, [...args, ...process.argv.slice(3)], {
  stdio: 'inherit',
  env: { ...process.env, BRIDGE_LOCAL_PUBLIC_KEY: PUBLISHABLE_KEY, ANTHROPIC_API_KEY: '' },
});
process.exitCode = result.status ?? 1;
