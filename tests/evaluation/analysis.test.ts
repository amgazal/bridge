import { it, expect, vi, afterEach } from 'vitest';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { analyzeOfferLetter } from '../../src/utils/offerLetterAnalyzer';
import { analyzeWithFallback } from '../../src/utils/aiOfferLetterClient';
import { REQUIREMENT_IDS } from '../../src/types/aiAnalysis';
import { letters, complete } from './letters';
const internship = {
  ...DEMO_STATE.cpt.internship,
  employer: 'Orchid Example Labs',
  startDate: '2029-06-04',
  endDate: '2029-08-24',
  hoursPerWeek: '32',
};
it('measures three-class accuracy and present precision and recall', () => {
  let correct = 0,
    tp = 0,
    fp = 0,
    fn = 0,
    falseReady = 0,
    falseGap = 0,
    incomplete = 0;
  const differences: string[] = [];
  for (const [id, text, labels] of letters) {
    const result = analyzeOfferLetter(text, internship);
    expect(result.checks.map((c) => c.id)).toEqual(REQUIREMENT_IDS);
    expect(labels).toMatch(/^[PMU]{7}$/);
    const actual = result.checks.map((c) => c.status[0].toUpperCase()).join('');
    for (let i = 0; i < labels.length; i++) {
      if (actual[i] === labels[i]) correct++;
      if (actual[i] === 'P') {
        if (labels[i] === 'P') tp++;
        else fp++;
      } else if (labels[i] === 'P') fn++;
    }
    if (actual !== labels) differences.push(id + ' ' + labels + '->' + actual);
    if (labels !== 'PPPPPPP') {
      incomplete++;
      if (result.band === 'ready') falseReady++;
    } else if (result.band !== 'ready') falseGap++;
  }
  console.log(
    JSON.stringify({
      documents: letters.length,
      correct,
      total: letters.length * 7,
      tp,
      fp,
      fn,
      accuracy: correct / (letters.length * 7),
      precision: tp / (tp + fp),
      recall: tp / (tp + fn),
      incomplete,
      falseReady,
      falseGap,
      differences,
    }),
  );
  expect(falseReady).toBe(0);
  expect(fp).toBe(0);
  expect(correct).toBeGreaterThanOrEqual(letters.length * 7 - 2);
});
afterEach(() => vi.unstubAllGlobals());
it('measures mocked wire validation and local recovery without a provider', async () => {
  const quotes = [
    'Orchid Example Labs',
    'June 4, 2029',
    'August 24, 2029',
    '32 hours per week',
    'You will build reporting tools, validate weekly data',
    '42 Example Street, Sampleville, NY 00000',
    'Rae Example',
  ];
  const requirements = REQUIREMENT_IDS.map((id, i) => ({
    id,
    status: 'present',
    evidence: quotes[i],
    explanation: 'Synthetic prose',
    actionNeeded: null,
  }));
  const invalidQuotes = ['May 2, 2029', 'August 24, 2029', 'June 4', 'June 4, 2031', null];
  const unsupported = invalidQuotes.map((evidence) =>
    requirements.map((r, i) => (i === 1 ? { ...r, evidence } : r)),
  );
  const malformed = [
    null,
    [],
    requirements.slice(1),
    [requirements[1], ...requirements.slice(1)],
    requirements.map((r, i) => (i === 0 ? { ...r, status: 'missing' } : r)),
    requirements.map((r, i) => (i === 0 ? { ...r, status: 'yes' } : r)),
  ];
  const cases = [requirements, ...unsupported, ...malformed];
  let acceptedUnsupported = 0,
    validated = 0,
    recovered = 0;
  for (const [i, items] of cases.entries()) {
    const analysis = {
      requirements: items,
      readinessScore: 20,
      summary: 'Synthetic prose',
      nextAction: 'Synthetic prose',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ ok: true, analysis })),
    );
    const out = await analyzeWithFallback(
      complete,
      internship,
      false,
      new AbortController().signal,
    );
    if (!out) throw Error('Unexpected cancellation');
    if (i > 0 && i <= unsupported.length && out.source === 'claude') acceptedUnsupported++;
    if (i === 0 ? out.source === 'claude' : !!out.fallbackReason?.includes('unusable')) validated++;
    if (i > 0 && out.source === 'local' && out.score === 100) recovered++;
    expect(out.score).toBe(100);
    expect(JSON.stringify(out)).not.toContain('Synthetic prose');
  }
  console.log(
    JSON.stringify({
      mocked: cases.length,
      validated,
      unsupported: unsupported.length,
      acceptedUnsupported,
      expectedFallback: cases.length - 1,
      recovered,
    }),
  );
  expect([validated, acceptedUnsupported, recovered]).toEqual([cases.length, 0, cases.length - 1]);
});
