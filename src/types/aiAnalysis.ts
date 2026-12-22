/**
 * The wire contract between the browser and the Netlify function.
 *
 * This file must stay dependency-free: it is imported by both the client
 * bundle and the server function, and it must never pull in the Anthropic SDK.
 */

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
export const MAX_LETTER_CHARS = 20_000;
export const MIN_LETTER_CHARS = 40;

/* ------------------------------- Validation ------------------------------- */

const STATUSES: readonly RequirementStatus[] = ['present', 'missing', 'unclear'];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function nullableString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  // Collapse newlines so multi-line excerpts read as one quoted line.
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return null;
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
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

  if (!Array.isArray(raw.requirements)) return null;
  if (!isNonEmptyString(raw.summary) || !isNonEmptyString(raw.nextAction)) return null;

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

    if (!isNonEmptyString(item.explanation)) return null;

    if (item.evidence != null && typeof item.evidence !== 'string') return null;
    const evidence = typeof item.evidence === 'string' ? item.evidence.replace(/\s+/g, ' ').trim() : '';
    if (status === 'present' && !evidence) return null;
    if (evidence && (evidence.length > 240 || !document.includes(evidence))) return null;

    byId.set(id, {
      id,
      status,
      evidence: evidence || null,
      explanation: item.explanation.trim(),
      actionNeeded: status === 'present' ? null : nullableString(item.actionNeeded, 300),
    });
  }

  // Every requirement must be accounted for — a partial answer is a failure.
  if (byId.size !== REQUIREMENT_IDS.length) return null;

  return {
    requirements: REQUIREMENT_IDS.map((id) => byId.get(id)!),
    readinessScore: readiness([...byId.values()]).score,
    summary: raw.summary.trim(),
    nextAction: raw.nextAction.trim(),
  };
}

/** Narrows an unknown fetch payload to the response union. */
export function parseAnalyzeResponse(input: unknown, letterText: string): AnalyzeResponseBody | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;

  if (raw.ok === true) {
    const analysis = parseAiAnalysis(raw.analysis, letterText);
    if (!analysis) return null;
    return { ok: true, analysis, model: typeof raw.model === 'string' ? raw.model : 'unknown' };
  }

  if (raw.ok === false && isNonEmptyString(raw.code)) {
    return {
      ok: false,
      code: raw.code as AnalyzeErrorCode,
      message: isNonEmptyString(raw.message) ? raw.message : 'Analysis failed.',
    };
  }

  return null;
}
