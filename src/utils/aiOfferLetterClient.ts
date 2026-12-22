import {
  MAX_LETTER_CHARS,
  parseAnalyzeResponse,
  type AiAnalysis,
  type AnalyzeErrorCode,
  type AnalyzeRequestBody,
} from '../types/aiAnalysis';

/** Matches the `path` exported by the Netlify function. */
const ENDPOINT = '/api/analyze-offer-letter';

/** Slightly longer than the server's own timeout so the server can answer first. */
const CLIENT_TIMEOUT_MS = 25_000;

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
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  const body: AnalyzeRequestBody = { letterText };

  let response: Response;
  let payload: unknown;
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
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
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AiAnalysisError('timeout', FALLBACK_REASON.timeout);
    }
    throw new AiAnalysisError('unreachable', FALLBACK_REASON.unreachable);
  } finally {
    clearTimeout(timer);
  }

  const parsed = parseAnalyzeResponse(payload, letterText);
  if (!parsed || (!response.ok && parsed.ok)) {
    throw new AiAnalysisError('malformed-response', FALLBACK_REASON['malformed-response']);
  }

  if (!parsed.ok) {
    throw new AiAnalysisError(parsed.code, FALLBACK_REASON[parsed.code] ?? parsed.message);
  }

  return parsed.analysis;
}
