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
