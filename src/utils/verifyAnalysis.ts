import type { AiAnalysis } from '../types/aiAnalysis';

/** Quotes, dashes, case and spacing differ between a letter and a quote of it. */
const normalize = (value: string) =>
  value
    .toLowerCase()
    .replace(/[“”"‘’']/g, '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

/** True when every part of the quote is really in the letter. */
export function isQuotedFrom(letter: string, quote: string): boolean {
  const source = normalize(letter);
  const parts = quote
    .split(/\.{3}|…/)
    .map(normalize)
    .filter(Boolean);
  return parts.length > 0 && parts.every((part) => source.includes(part));
}

const POINTS = { present: 1, unclear: 0.5, missing: 0 } as const;

/**
 * Holds the model to the letter. A "present" finding whose quote is not in the
 * letter becomes "unclear", invented quotes are dropped, and the score is
 * worked out here instead of being taken from the model.
 */
export function verifyAnalysis(analysis: AiAnalysis, letter: string): AiAnalysis {
  const requirements = analysis.requirements.map((item) => {
    const supported = item.evidence !== null && isQuotedFrom(letter, item.evidence);
    if (supported) return item;
    if (item.status !== 'present') return { ...item, evidence: null };
    return {
      ...item,
      status: 'unclear' as const,
      evidence: null,
      explanation: 'This may be in your letter, but Bridge could not find the exact wording.',
      actionNeeded: 'Read the letter yourself for this one, and ask your employer if it is not there.',
    };
  });
  const total = requirements.reduce((sum, item) => sum + POINTS[item.status], 0);
  return {
    ...analysis,
    requirements,
    readinessScore: Math.round((total / requirements.length) * 100),
  };
}
