import { spawnSync } from 'node:child_process';

// Request loopback binding. Docker Desktop may override the network option.
const network = 'bridge_phase3_loopback';
const option = 'com.docker.network.bridge.host_binding_ipv4';
function docker(...args) {
  return spawnSync('docker', args, { encoding: 'utf8' });
}
const inspect = () => docker('network', 'inspect', network, '--format', '{{json .Options}}');
if (inspect().status !== 0) {
  const created = docker('network', 'create', '--opt', option + '=127.0.0.1', network);
  if (created.status !== 0) throw Error('Could not create Bridge network. Check Docker.');
}
if (JSON.parse(inspect().stdout)?.[option] !== '127.0.0.1') throw Error('Unsafe network binding.');
const excluded =
  'realtime,storage-api,imgproxy,edge-runtime,logflare,vector,studio,postgres-meta,supavisor';
const start = spawnSync('supabase', ['start', '--network-id', network, '-x', excluded], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
if (start.status !== 0) throw Error('Local Supabase failed to start.');
const ports = docker('ps', '--filter', 'name=_bridge-phase3', '--format', '{{.Ports}}');
if (
  ports.status !== 0 ||
  ![57321, 57322, 57324].every((p) => ports.stdout.includes('127.0.0.1:' + p + '->')) ||
  /0\.0\.0\.0:|\[::\]:/.test(ports.stdout)
) {
  console.warn(
    'WARNING: Docker may expose local Auth, database and inbox to your network. Use only an isolated trusted network and synthetic data. Set Docker Desktop to Localhost by default, then stop and restart Bridge.',
  );
}
console.log('Bridge API, database and development inbox are running.');
