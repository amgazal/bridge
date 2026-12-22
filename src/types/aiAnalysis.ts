/**
 * The wire contract between the browser and the Netlify function.
 *
 * This file must stay dependency-free: it is imported by both the client
 * bundle and the server function, and it must never pull in the Anthropic SDK.
 */

import { documentChecks } from '../utils/offerLetterAnalyzer.ts';
import { readiness } from '../utils/readiness.ts';

export const REQUIREMENT_IDS = [
  'employer-document',
  'start-date',
  'end-date',
  'hours-per-week',
  'duties',
  'employer-address',
  'signature',
] as const;

export type RequirementId = (typeof REQUIREMENT_IDS)[number];

export type RequirementStatus = 'present' | 'missing' | 'unclear';

export interface RequirementFinding {
  id: RequirementId;
  status: RequirementStatus;
  /** Short exact excerpt from the letter, or null when there is none. */
  evidence: string | null;
  explanation: string;
  /** Next action when the item is missing or unclear, otherwise null. */
  actionNeeded: string | null;
}

export interface AiAnalysis {
  requirements: RequirementFinding[];
  readinessScore: number;
  summary: string;
  nextAction: string;
}

/* --------------------------------- Wire ---------------------------------- */

export interface AnalyzeRequestBody {
  letterText: string;
}

export type AnalyzeErrorCode =
  | 'not-configured'
  | 'invalid-input'
  | 'too-long'
  | 'rate-limited'
  | 'upstream-error'
  | 'malformed-response';

export type AnalyzeResponseBody =
  | { ok: true; analysis: AiAnalysis; model: string }
  | { ok: false; code: AnalyzeErrorCode; message: string };

/** Keeps prompt size — and cost — bounded. Typical offer letters are ~2–4k. */
export {MAX_BODY_BYTES,SERVER_TIMEOUT_MS,MAX_LETTER_CHARS,MIN_LETTER_CHARS} from './analysisLimits.ts';

/* ------------------------------- Validation ------------------------------- */

const STATUSES: readonly RequirementStatus[] = ['present', 'missing', 'unclear'];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

// Require a quote from the matching local clause. A literal substring elsewhere
// in the letter (e.g. the acceptance deadline) cannot establish a positive.
function supports(id: RequirementId, quote: string, excerpt: string) {
  const anchor = excerpt.replace(/\s+/g, ' ').trim();
  if (!anchor) return false;
  if (id === 'signature') {
    const signer = excerpt
      .split(/[,\n]/)
      .map((v) => v.trim())
      .filter(Boolean)[1];
    return !!signer && quote.includes(signer) && (anchor.includes(quote) || quote.includes(anchor));
  }
  if (id === 'duties')
    return quote.includes(anchor) || (anchor.includes(quote) && quote.split(' ').length >= 6);
  return quote.includes(anchor);
}

/**
 * Validates model output before it is allowed anywhere near the UI.
 *
 * Deliberately strict and total: every requirement must be present exactly
 * once, statuses must be in range, and the score must be a real number in
 * 0–100. Anything else returns null so the caller can fall back rather than
 * render a half-parsed object.
 */
export function parseAiAnalysis(input: unknown, letterText: string): AiAnalysis | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;

  if (
    Object.keys(raw).length !== 4 ||
    !Array.isArray(raw.requirements) ||
    raw.requirements.length !== REQUIREMENT_IDS.length
  )
    return null;
  if (
    !isNonEmptyString(raw.summary) ||
    !isNonEmptyString(raw.nextAction) ||
    raw.nextAction.length > 500 ||
    raw.summary.length > 500
  )
    return null;

  const anchors = documentChecks(letterText);
  const document = letterText.replace(/\s+/g, ' ').trim();
  const score = raw.readinessScore;
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) return null;

  const byId = new Map<RequirementId, RequirementFinding>();

  for (const entry of raw.requirements) {
    if (!entry || typeof entry !== 'object') return null;
    const item = entry as Record<string, unknown>;

    const id = item.id as RequirementId;
    if (!REQUIREMENT_IDS.includes(id)) return null;
    if (byId.has(id)) return null;

    const status = item.status as RequirementStatus;
    if (!STATUSES.includes(status)) return null;

    if (
      Object.keys(item).length !== 5 ||
      !(
        item.actionNeeded === null ||
        (typeof item.actionNeeded === 'string' && item.actionNeeded.length <= 500)
      ) ||
      !(item.evidence === null || typeof item.evidence === 'string')
    )
      return null;
    if (!isNonEmptyString(item.explanation) || item.explanation.length > 500) return null;

    const evidence =
      typeof item.evidence === 'string' ? item.evidence.replace(/\s+/g, ' ').trim() : '';
    const anchor = anchors.find((c) => c.id === id)!;
    if (status === 'missing' && evidence) return null;
    if (
      status === 'present' &&
      (!evidence || anchor.status !== 'present' || !supports(id, evidence, anchor.evidence ?? ''))
    )
      return null;
    if (
      status === 'unclear' &&
      evidence &&
      (!anchor.evidence || !supports(id, evidence, anchor.evidence))
    )
      return null;
    if (evidence && (evidence.length > 240 || !document.includes(evidence))) return null;

    byId.set(id, {
      id,
      status,
      evidence: evidence || null,
      explanation: 'Review this finding.',
      actionNeeded: null,
    });
  }

  // Every requirement must be accounted for — a partial answer is a failure.
  if (byId.size !== REQUIREMENT_IDS.length) return null;

  return {
    requirements: REQUIREMENT_IDS.map((id) => byId.get(id)!),
    readinessScore: readiness([...byId.values()]).score,
    summary: 'Document completeness only.',
    nextAction: 'Review the findings.',
  };
}

/** Narrows an unknown fetch payload to the response union. */
export function parseAnalyzeResponse(
  input: unknown,
  letterText: string,
): AnalyzeResponseBody | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;

  if (raw.ok === true) {
    const analysis = parseAiAnalysis(raw.analysis, letterText);
    if (!analysis) return null;
    return { ok: true, analysis, model: 'Claude' };
  }

  if (
    raw.ok === false &&
    isNonEmptyString(raw.code) &&
    [
      'not-configured',
      'invalid-input',
      'too-long',
      'rate-limited',
      'upstream-error',
      'malformed-response',
    ].includes(raw.code)
  ) {
    return {
      ok: false,
      code: raw.code as AnalyzeErrorCode,
      message: 'Analysis failed.',
    };
  }

  return null;
}
