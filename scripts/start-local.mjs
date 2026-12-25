import { spawnSync } from 'node:child_process';

import { docker, requireLocalEngine, checkBindings } from './isolation.mjs';

requireLocalEngine();
const network = 'bridge_phase3_loopback';
const option = 'com.docker.network.bridge.host_binding_ipv4';
const inspect = () => docker('network', 'inspect', network, '--format', '{{json .Options}}');
if (inspect().status !== 0) {
  const created = docker('network', 'create', '--opt', option + '=127.0.0.1', network);
  if (created.status !== 0) throw Error('Could not create Bridge network. Check Docker.');
}
if (JSON.parse(inspect().stdout)?.[option] !== '127.0.0.1') throw Error('Unsafe network binding.');
// Probe Docker's implicit publishing before any database service listens.
// Relay CI also consumes postgres:17. This container only runs sleep.
const probe = docker(
  'run',
  '--rm',
  '-d',
  '--network',
  network,
  '-p',
  '65534/tcp',
  '--read-only',
  '--cap-drop=ALL',
  '--security-opt=no-new-privileges',
  '--entrypoint',
  '/bin/sleep',
  'postgres:17',
  '20',
);
if (probe.status !== 0)
  throw Error('Docker binding preflight failed. Check availability of postgres:17.');
const id = probe.stdout.trim();
try {
  const result = docker('inspect', '--format', '{{json .NetworkSettings.Ports}}', id);
  const bindings = result.status === 0 && JSON.parse(result.stdout)['65534/tcp'];
  if (!bindings?.length || !bindings.every((binding) => binding.HostIp === '127.0.0.1'))
    throw Error(
      'Docker binding preflight rejected a missing or non-loopback port. Supabase was not started.',
    );
  console.log('Docker published only on 127.0.0.1 in the preflight.');
} finally {
  docker('stop', '--time', '1', id);
}
const excluded =
  'realtime,storage-api,imgproxy,edge-runtime,logflare,vector,studio,postgres-meta,supavisor';
const start = spawnSync('supabase', ['start', '--network-id', network, '-x', excluded], {
  stdio: 'ignore',
});
try {
  if (start.status !== 0)
    throw Error('Local Supabase failed to start. Check Docker and available ports.');
  checkBindings();
} catch (error) {
  spawnSync('supabase', ['stop'], { stdio: 'ignore' });
  throw error;
}
