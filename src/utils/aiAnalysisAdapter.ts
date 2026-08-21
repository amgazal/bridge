import type { AiAnalysis } from '../types/aiAnalysis';
import type { CheckStatus, OfferCheckId, OfferCheckResult, OfferLetterAnalysis } from '../types';
import { bandFor } from './offerLetterAnalyzer';

/**
 * Maps a validated Claude result onto the shape the existing UI already
 * renders. The requirement ids are deliberately the same on both sides, so no
 * component needs to know which engine produced the analysis.
 */
export function toOfferLetterAnalysis(ai: AiAnalysis, model: string): OfferLetterAnalysis {
  const checks: OfferCheckResult[] = ai.requirements.map((requirement) => ({
    id: requirement.id as OfferCheckId,
    status: requirement.status as CheckStatus,
    evidence: requirement.evidence,
    // The deterministic engine's `note` and the model's `explanation` occupy
    // the same slot; the action is rendered separately as "What to do".
    note: requirement.explanation,
    actionNeeded: requirement.actionNeeded,
  }));

  const count = (status: CheckStatus) => checks.filter((check) => check.status === status).length;
  const score = Math.max(0, Math.min(100, Math.round(ai.readinessScore)));

  return {
    score,
    band: bandFor(score),
    checks,
    presentCount: count('present'),
    unclearCount: count('unclear'),
    missingCount: count('missing'),
    // Cross-checking against entered details stays a local, deterministic job.
    consistencyNotes: [],
    source: 'claude',
    model,
    summary: ai.summary,
    nextAction: ai.nextAction,
  };
}
