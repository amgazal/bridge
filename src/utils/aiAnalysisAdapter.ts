import type { AiAnalysis } from '../types/aiAnalysis';
import { OFFER_CHECK_BY_ID } from '../data/offerCheckDefinitions';
import type { OfferCheckResult, OfferLetterAnalysis } from '../types';
import { readiness, ANALYSIS_VERSIONS } from './readiness';

/**
 * Maps a validated Claude result onto the shape the existing UI already
 * renders. The requirement ids are deliberately the same on both sides, so no
 * component needs to know which engine produced the analysis.
 */
export function toOfferLetterAnalysis(ai: AiAnalysis, model: string): OfferLetterAnalysis {
  const checks: OfferCheckResult[] = ai.requirements.map((requirement) => ({
    id: requirement.id,
    status: requirement.status,
    evidence: requirement.evidence,
    // Model prose may make unsupported recommendations. Use Bridge's own actions.
    note:
      requirement.status === 'present'
        ? 'Review the excerpt below.'
        : requirement.status === 'unclear'
          ? 'This detail needs review.'
          : 'No clear evidence found.',
  }));

  const gap = checks.find((check) => check.status !== 'present');
  return {
    ...readiness(checks),
    nextAction: gap
      ? OFFER_CHECK_BY_ID[gap.id].howToFix
      : 'Review the excerpts and keep a copy of your letter.',
    checks,
    // Cross-checking against entered details stays a local, deterministic job.
    consistencyNotes: [],
    ...ANALYSIS_VERSIONS,
    source: 'claude',
    model,
  };
}
