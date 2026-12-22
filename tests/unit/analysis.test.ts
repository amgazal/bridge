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
