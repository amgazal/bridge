// Only closed vocabularies cross this boundary. Never accept errors or metadata.
const events = [
  'application',
  'route',
  'authentication',
  'session',
  'sync',
  'analysis',
  'fallback',
  'reminder',
  'webhook',
  'database',
  'relay',
  'configuration',
] as const;
const outcomes = ['temporary', 'permanent', 'action', 'healthy'] as const;
export function report(event: (typeof events)[number], outcome: (typeof outcomes)[number]) {
  if (!events.includes(event) || !outcomes.includes(outcome)) return;
  const id = globalThis.crypto?.randomUUID?.();
  const record = JSON.stringify({ event, outcome, id });
  if (outcome === 'healthy') console.info(record);
  else console.warn(record);
  return id;
}

export function classify(status?: number) {
  if (!status || status >= 500 || status === 429 || status === 408) return 'temporary';
  if (status === 401 || status === 403 || status === 409 || status === 422) return 'action';
  return 'permanent';
}
