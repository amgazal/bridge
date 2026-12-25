import { MAX_BODY_BYTES, SERVER_TIMEOUT_MS } from '../../src/types/aiAnalysis';
import { analyzeWithFallback } from '../../src/utils/aiOfferLetterClient';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { complete } from '../evaluation/letters';
import { personalSnapshot, hydrate } from '../../src/persistence/codec';
import { createPersonalState } from '../../src/state/initialState';

import { afterEach, expect, it, vi } from 'vitest';
import { REQUIREMENT_IDS, type AiAnalysis } from '../../src/types/aiAnalysis';
import { requestAiAnalysis } from '../../src/utils/aiOfferLetterClient';
import handler from '../../netlify/functions/analyze-offer-letter.mts';

const parse = vi.hoisted(() => vi.fn());
vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = { parse };
    static AuthenticationError = class extends Error {};
    static RateLimitError = class extends Error {};
    static APIError = class extends Error {};
  },
}));
const letter = 'Fictional company letter. The internship begins June 7, 2027.';
function output(): AiAnalysis {
  return {
    requirements: REQUIREMENT_IDS.map((id) => ({
      id,
      status: 'missing',
      evidence: null,
      explanation: 'Absent',
      actionNeeded: null,
    })),
    readinessScore: 100,
    summary: 'Example',
    nextAction: 'Review',
  };
}
function call() {
  return handler(
    new Request('http://localhost/api/analyze-offer-letter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ letterText: letter }),
    }),
  );
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  parse.mockReset();
});
it('runs without a key and makes no upstream call', async () => {
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  expect((await call()).status).toBe(503);
  expect(parse).not.toHaveBeenCalled();
});
it('recomputes even a plausible but conflicting score on both sides', async () => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'synthetic');
  parse.mockResolvedValue({ parsed_output: output() });
  const body = await (await call()).json();
  expect(body.analysis.readinessScore).toBe(0);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...body, analysis: output() })));
  expect((await requestAiAnalysis(letter)).readinessScore).toBe(0);
});
it.each(['fabricated', 'absent', 'duplicate', 'incomplete', 'unknown', 'bad-score'])(
  'rejects %s findings',
  async (kind) => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'synthetic');
    const data = output();
    const [first] = data.requirements;
    if (kind === 'duplicate') data.requirements[1] = first;
    if (kind === 'incomplete') data.requirements.pop();
    if (kind === 'unknown') Object.assign(first, { status: 'invalid' });
    if (kind === 'bad-score') data.readinessScore = 101;
    if (kind === 'absent' || kind === 'fabricated') first.status = 'present';
    if (kind === 'fabricated') first.evidence = 'Imaginary evidence';
    parse.mockResolvedValue({ parsed_output: data });
    expect((await call()).status).toBe(502);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: true, analysis: data })));
    await expect(requestAiAnalysis(letter)).rejects.toMatchObject({ code: 'malformed-response' });
  },
);
it('allows evidence with normalized whitespace', async () => {
  const data = output();
  Object.assign(data.requirements[1], { status: 'present', evidence: 'June  7, 2027' });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: true, analysis: data })));
  expect((await requestAiAnalysis(letter)).readinessScore).toBe(14);
});
it('handles unavailable upstream', async () => {
  vi.stubEnv('ANTHROPIC_API_KEY', 'synthetic');
  parse.mockRejectedValue(new Error('synthetic outage'));
  expect((await call()).status).toBe(502);
});
it('recognizes a non-JSON platform rate limit response', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Busy', { status: 429 })));
  await expect(requestAiAnalysis(letter)).rejects.toMatchObject({ code: 'rate-limited' });
});

const canary = 'SYNTHETIC_PRIVATE_6';
const contact = canary + '@example.test';
function post(body: unknown, signal?: AbortSignal, headers?: HeadersInit) {
  vi.stubEnv('ANTHROPIC_API_KEY', 'synthetic');
  return handler(
    new Request('http://localhost/api/analyze-offer-letter', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      signal,
      body: JSON.stringify(body),
    }),
  );
}
function compact() {
  return {
    requirements: REQUIREMENT_IDS.map((id) => ({
      id,
      status: id === 'start-date' ? 'present' : 'missing',
      evidence: id === 'start-date' ? 'June 4, 2029' : '',
    })),
  };
}
it('masks identifiers, limits generation and returns only validated evidence and controlled prose', async () => {
  parse.mockResolvedValue({ parsed_output: compact(), stop_reason: 'end_turn' });
  const response = await post({
    letterText: complete + '\n' + contact + ' (202) 555-0136 000-00-0000',
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('no-store');
  const [body, options] = parse.mock.calls[0];
  expect(body.messages[0].content).not.toMatch(/SYNTHETIC_PRIVATE_6|555-0136|000-00-0000/);
  expect(body.messages[0].content).toContain('June 4, 2029');
  expect(body.max_tokens).toBeLessThan(4000);
  expect(options.signal.aborted).toBe(false);
  const result = await response.json();
  expect(result.analysis.readinessScore).toBe(14);
  expect(JSON.stringify(result)).not.toContain(canary);
});
it('rejects untrusted origins, oversized streams and unrelated fields before processing', async () => {
  expect(
    (await post({ letterText: letter }, undefined, { origin: 'https://other.example' })).status,
  ).toBe(403);
  expect((await post({ letterText: letter, profile: canary })).status).toBe(400);
  for (const length of [20001, MAX_BODY_BYTES])
    expect((await post({ letterText: 'a'.repeat(length) })).status).toBe(413);
  expect(parse).not.toHaveBeenCalled();
});
it('rejects a plausible finding contradicted by the document', async () => {
  parse.mockResolvedValue({ parsed_output: compact() });
  expect((await post({ letterText: complete + '\nStart date: June 8, 2029' })).status).toBe(502);
});
it.each(['max_tokens', 'refusal', 'pause_turn'])(
  'rejects incomplete stop reason %s',
  async (stop_reason) => {
    parse.mockResolvedValue({ parsed_output: compact(), stop_reason });
    expect((await post({ letterText: complete })).status).toBe(502);
  },
);
it('limits concurrent provider work, propagates cancellation and releases slots', async () => {
  const abort = new AbortController();
  parse.mockImplementation(
    (_, { signal }) =>
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error(canary)))),
  );
  const requests = Array.from({ length: 3 }, () => post({ letterText: complete }, abort.signal));
  await vi.waitFor(() => expect(parse).toHaveBeenCalledTimes(3));
  expect((await post({ letterText: complete })).status).toBe(429);
  abort.abort();
  for (const response of await Promise.all(requests)) {
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain(canary);
  }
  parse.mockResolvedValue({ parsed_output: compact() });
  expect((await post({ letterText: complete })).status).toBe(200);
});
const check = (signal = new AbortController().signal) =>
  analyzeWithFallback(complete, DEMO_STATE.cpt.internship, true, signal);
it('times out once and uses a local result', async () => {
  vi.useFakeTimers();
  try {
    const fetchMock = vi.fn(
      (_, { signal }) =>
        new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
    );
    vi.stubGlobal('fetch', fetchMock);
    const pending = check();
    await vi.advanceTimersByTimeAsync(SERVER_TIMEOUT_MS + 5000);
    expect(await pending).toMatchObject({
      source: 'local',
      score: 100,
      fallbackReason: expect.stringMatching(/too long/),
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
it('discards even a late fetch that ignores abort without committing fallback', async () => {
  const controller = new AbortController();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ok: true, analysis: output() })),
  );
  const pending = check(controller.signal);
  controller.abort();
  expect(await pending).toBeNull();
});
it.each(['error', 'non-json', 'unknown', 'rate-limit'])(
  'recovers from %s without reflecting upstream text',
  async (kind) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (kind === 'error') throw Error(canary);
        if (kind === 'unknown') return Response.json({ ok: false, code: canary, message: canary });
        return new Response(canary, { status: kind === 'rate-limit' ? 429 : 503 });
      }),
    );
    const result = await check();
    expect(result).toMatchObject({
      source: 'local',
      score: 100,
      contractVersion: 2,
      implementationVersion: 2,
    });
    expect(JSON.stringify(result)).not.toContain(canary);
  },
);
it('downgrades AI findings for a changed year and persists sanitized metadata only', async () => {
  const result = output();
  Object.assign(result.requirements[1], { status: 'present', evidence: 'June 4, 2029' });
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ok: true, analysis: result })),
  );
  const state = createPersonalState();
  state.cpt.internship.startDate = '2030-06-04';
  const analysis = await analyzeWithFallback(
    complete,
    state.cpt.internship,
    false,
    new AbortController().signal,
  );
  expect(analysis?.checks[1].status).toBe('unclear');
  expect(analysis?.score).toBe(7);
  Object.assign(state.cpt.offerLetter, {
    analysis,
    text: complete,
    documentRevision: 0,
    inputRevision: 0,
    analyzedAt: new Date().toISOString(),
  });
  const saved = personalSnapshot(state);
  expect(saved.cpt.result).toMatchObject({
    source: 'claude',
    contractVersion: 2,
    implementationVersion: 2,
    mismatch: true,
  });
  expect(JSON.stringify(saved)).not.toMatch(
    /Orchid Example|Rae Example|June 4|evidence|explanation/,
  );
  expect(hydrate(saved)?.cpt.offerLetter.analysis).toMatchObject({
    score: 7,
    contractVersion: 2,
    implementationVersion: 2,
  });
});
