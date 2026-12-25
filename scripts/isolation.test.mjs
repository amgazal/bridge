import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isolated } from './isolation.mjs';
test('all required ports must be local, including secondary IPv6 bindings', () => {
  const ports = ['57321', '57322', '57324'].map((HostPort) => ({
    tcp: [{ HostIp: '127.0.0.1', HostPort }],
  }));
  assert.ok(isolated(ports));
  assert.ok(!isolated(ports.slice(1)));
  for (const HostIp of ['::', '0.0.0.0', '192.0.2.1', ''])
    assert.ok(!isolated([...ports, { tcp: [{ HostIp, HostPort: '57321' }] }]));
});
