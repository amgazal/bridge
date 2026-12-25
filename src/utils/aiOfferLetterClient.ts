import { report } from '../operations';
import { analyzeOfferLetter, compareInternship } from './offerLetterAnalyzer';
import { toOfferLetterAnalysis } from './aiAnalysisAdapter';
import type { InternshipInfo, OfferLetterAnalysis } from '../types';
import {
  MAX_LETTER_CHARS,
  MIN_LETTER_CHARS,
  SERVER_TIMEOUT_MS,
  parseAnalyzeResponse,
  type AiAnalysis,
  type AnalyzeErrorCode,
  type AnalyzeRequestBody,
} from '../types/aiAnalysis';

/** Matches the `path` exported by the Netlify function. */
const ENDPOINT = '/api/analyze-offer-letter';

/** Slightly longer than the server's own timeout so the server can answer first. */
const CLIENT_TIMEOUT_MS = SERVER_TIMEOUT_MS + 5000;

export type AnalysisFailureCode = AnalyzeErrorCode | 'unreachable' | 'timeout';

export class AiAnalysisError extends Error {
  readonly code: AnalysisFailureCode;

  constructor(code: AnalysisFailureCode, message: string) {
    super(message);
    this.name = 'AiAnalysisError';
    this.code = code;
  }
}

/** Short, student-facing explanation of why the local checker was used instead. */
export const FALLBACK_REASON: Record<AnalysisFailureCode, string> = {
  'not-configured': 'AI analysis is not configured on this deployment.',
  'invalid-input': 'The letter could not be sent for AI analysis.',
  'too-long': `The letter is longer than the ${MAX_LETTER_CHARS.toLocaleString()} character limit for AI analysis.`,
  'rate-limited': 'The AI service is busy right now.',
  'upstream-error': 'The AI service could not be reached.',
  'malformed-response': 'The AI service returned an unusable result.',
  unreachable: 'The AI service is unavailable.',
  timeout: 'The AI service took too long to respond.',
};

/**
 * Posts only the letter text to the server function.
 *
 * Every failure path — unreachable, non-JSON, malformed, timed out — surfaces
 * as an `AiAnalysisError` so the caller can fall back deterministically.
 */
export async function requestAiAnalysis(
  letterText: string,
  signal?: AbortSignal,
): Promise<AiAnalysis> {
  const length = letterText.trim().length;
  if (length < MIN_LETTER_CHARS)
    throw new AiAnalysisError('invalid-input', FALLBACK_REASON['invalid-input']);
  if (letterText.length > MAX_LETTER_CHARS)
    throw new AiAnalysisError('too-long', FALLBACK_REASON['too-long']);
  signal?.throwIfAborted();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  const body: AnalyzeRequestBody = { letterText };

  let response: Response;
  let payload: unknown;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      redirect: 'error',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
    });
    if (response.status === 429) {
      throw new AiAnalysisError('rate-limited', FALLBACK_REASON['rate-limited']);
    }
    payload = await response.json();
  } catch (error) {
    if (error instanceof AiAnalysisError) throw error;
    signal?.throwIfAborted();
    if (
      controller.signal.aborted ||
      (error instanceof DOMException && error.name === 'AbortError')
    ) {
      throw new AiAnalysisError('timeout', FALLBACK_REASON.timeout);
    }
    throw new AiAnalysisError('unreachable', FALLBACK_REASON.unreachable);
  } finally {
    clearTimeout(timer);
  }

  signal?.throwIfAborted();
  if (controller.signal.aborted) throw new AiAnalysisError('timeout', FALLBACK_REASON.timeout);
  const parsed = parseAnalyzeResponse(payload, letterText);
  if (!parsed || (!response.ok && parsed.ok)) {
    throw new AiAnalysisError('malformed-response', FALLBACK_REASON['malformed-response']);
  }

  if (!parsed.ok) {
    throw new AiAnalysisError(
      parsed.code,
      FALLBACK_REASON[parsed.code] ?? FALLBACK_REASON.unreachable,
    );
  }

  return parsed.analysis;
}

export async function analyzeWithFallback(
  text: string,
  internship: InternshipInfo,
  sample: boolean,
  signal: AbortSignal,
): Promise<OfferLetterAnalysis | null> {
  try {
    const ai = await requestAiAnalysis(text, signal);
    if (signal.aborted) return null;
    const result = toOfferLetterAnalysis(ai, 'Claude');
    return sample ? result : compareInternship(result, text, internship);
  } catch (error) {
    if (signal.aborted) return null;
    const code = error instanceof AiAnalysisError ? error.code : 'unreachable';
    report(
      'fallback',
      code === 'not-configured'
        ? 'permanent'
        : code === 'invalid-input' || code === 'too-long'
          ? 'action'
          : 'temporary',
    );
    return {
      ...analyzeOfferLetter(text, internship, !sample),
      fallbackReason:
        error instanceof AiAnalysisError ? error.message : FALLBACK_REASON.unreachable,
    };
  }
}
