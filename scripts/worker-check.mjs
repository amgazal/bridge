import { spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { RelayClient } from '@amgazal/relay-sdk';

if (process.env.RUNNER_ENVIRONMENT !== 'github-hosted') throw Error('Disposable CI only');
function compose(...args) {
  const run = spawnSync(
    'docker',
    ['compose', '-p', 'bridge-relay-ci', '-f', '.relay-ci/compose.yaml', ...args],
    { encoding: 'utf8', timeout: 120000 },
  );
  if (run.status !== 0) throw Error('Relay fixture setup failed');
  return run.stdout.trim();
}
const admin = (...args) => compose('exec', '-T', 'api', '/relay-admin', ...args);
const app = admin('create', 'Bridge ' + crypto.randomUUID());
const apiKey = admin('issue', app).split(/\s+/)[1];
const relay = new RelayClient({ baseUrl: 'http://127.0.0.1:8080', apiKey });
async function wait(job, status, attempts) {
  for (let i = 0; i < 90; i++) {
    const current = await relay.get(job.id);
    if (current.status === status && current.attempt_count === attempts) return;
    await sleep(500);
  }
  throw Error('Worker did not reach expected state');
}
const first = await relay.submit({ type: 'demo.noop', payload: {} });
await wait(first, 'queued', 0);
compose('up', '-d', '--no-deps', 'worker');
await wait(first, 'succeeded', 1);
await wait(await relay.submit({ type: 'demo.fail', payload: {}, max_attempts: 2 }), 'dead', 2);
// No destinations are configured. A real scoped webhook job must fail closed.
const eventId = crypto.randomUUID();
await wait(
  await relay.submit({
    type: 'webhook.deliver',
    payload: {
      destination: 'reminder-events',
      event_id: eventId,
      event_type: 'bridge.reminder.due.v1',
      data: { contract_version: 1 },
    },
    max_attempts: 1,
    idempotency_key: 'bridge-reminder:' + eventId + ':v1',
  }),
  'dead',
  1,
);
console.log('Unconfigured scoped webhook failed closed after one attempt');
compose('stop', 'worker');
const pending = await relay.submit({ type: 'demo.noop', payload: {} });
await wait(pending, 'queued', 0);
compose('start', 'worker');
await wait(pending, 'succeeded', 1);
console.log(
  'Real Relay worker passed queued execution, two-attempt exhaustion and restart recovery',
);
