import { spawnSync } from 'node:child_process';

export function docker(...args) {
  return spawnSync('docker', args, { encoding: 'utf8' });
}

export function requireLocalEngine() {
  const endpoint =
    process.env.DOCKER_HOST ||
    docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}').stdout?.trim();
  if (
    process.platform !== 'linux' ||
    process.env.DOCKER_CONTEXT ||
    endpoint !== 'unix:///var/run/docker.sock' ||
    /desktop/i.test(docker('info', '--format', '{{.OperatingSystem}}').stdout || 'Desktop')
  ) {
    throw Error(
      'Bridge requires native Linux with local Docker Engine. Desktop may publish IPv6 wildcard ports. Use npm run dev or disposable CI.',
    );
  }
}

export function isolated(ports) {
  const bindings = ports.flatMap((p) => Object.values(p).flat()).filter(Boolean);
  return (
    bindings.every((b) => b.HostIp === '127.0.0.1') &&
    ['57321', '57322', '57324'].every((port) => bindings.some((b) => b.HostPort === port))
  );
}

export function checkBindings() {
  const list = docker('ps', '--filter', 'name=_bridge-phase3$', '--format', '{{.ID}}');
  if (list.status !== 0 || !list.stdout.trim()) throw Error('Bridge containers unavailable.');
  const ports = docker(
    'inspect',
    '--format',
    '{{json .NetworkSettings.Ports}}',
    ...list.stdout.trim().split(/\s+/),
  );
  if (
    ports.status !== 0 ||
    !isolated(
      ports.stdout
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line)),
    )
  ) {
    throw Error('Unverified Bridge bindings. Stop the stack and inspect Docker.');
  }
  console.log(
    'Verified Bridge ports 57321, 57322 and 57324. All published bindings use 127.0.0.1.',
  );
}
