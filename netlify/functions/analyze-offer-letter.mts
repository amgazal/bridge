import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { Config } from '@netlify/functions';
import { z } from 'zod';
import {
  MAX_LETTER_CHARS,
  MIN_LETTER_CHARS,
  REQUIREMENT_IDS,
  parseAiAnalysis,
  type AnalyzeErrorCode,
  type AnalyzeResponseBody,
} from '../../src/types/aiAnalysis.ts';

/**
 * Server-side offer-letter analysis.
 *
 * The Anthropic API key is read here and only here — it is never sent to, or
 * referenced by, anything in the browser bundle. The browser posts the letter
 * text and receives structured findings back.
 */

/**
 * Cost-efficient current model that is reliable at structured extraction.
 * Overridable with ANTHROPIC_MODEL without touching code.
 */
const DEFAULT_MODEL = 'claude-sonnet-5';

/** Leaves headroom under Netlify's synchronous function timeout. */
const REQUEST_TIMEOUT_MS = 20_000;

const RequirementSchema = z.object({
  id: z.enum(REQUIREMENT_IDS),
  status: z.enum(['present', 'missing', 'unclear']),
  evidence: z
    .string()
    .describe('Short exact excerpt copied verbatim from the letter, or an empty string if none.'),
  explanation: z.string().describe('One concise sentence explaining the status.'),
  actionNeeded: z
    .string()
    .describe('Concise next action if missing or unclear, otherwise an empty string.'),
});

const AnalysisSchema = z.object({
  requirements: z.array(RequirementSchema).describe('Exactly one entry per requirement, in order.'),
  readinessScore: z.number().describe('0-100 document readiness score.'),
  summary: z.string().describe('One or two sentences on the state of the document.'),
  nextAction: z.string().describe('The single strongest next action for the student.'),
});

const SYSTEM_PROMPT = `You check whether an internship offer letter contains seven details. You are assessing DOCUMENT COMPLETENESS ONLY.

Requirements to check, by id:
1. employer-document — the text is identifiable as an employer's document (letterhead, company name, or company contact details)
2. start-date — a specific calendar start date
3. end-date — a specific calendar end date
4. hours-per-week — a specific number of hours per week
5. duties — a detailed description of duties, responsibilities, or tasks
6. employer-address — a U.S. street/work address (street line plus city, state, ZIP)
7. signature — a signature block and a date. You are reading plain text, where a handwritten or graphical signature can never appear, so do not require one: a closing (such as "Sincerely"), the sender's name, and a date together count as "present". Use "unclear" if the sender's name or the date is absent, and "missing" if there is no closing or sender at all.

Rules, in priority order:
- Give a verbatim excerpt of at most 240 characters for every present item. Never invent evidence. The "evidence" field must be text copied verbatim from the letter. If you cannot copy exact text, use an empty string.
- Never infer information that is not literally present. Do not guess a date from a season, a duration, or context.
- If a detail is present but vague, ambiguous, or only partially stated, use "unclear" — not "present" and not "missing".
- Use "present" only when the detail is explicitly and specifically stated.
- Use "missing" when the detail does not appear at all.
- If you are uncertain, use "unclear".

You must NOT: determine CPT or visa eligibility, state or imply that any university will approve or reject a request, or give immigration or legal advice. You are not assessing eligibility — only whether the document contains these seven details.

readinessScore: percentage of the seven requirements satisfied, counting "present" as 1, "unclear" as 0.5, "missing" as 0, rounded to a whole number.
summary: one or two sentences on document completeness only.
nextAction: the single most useful next step, normally asking the employer for the most important missing or unclear detail. If everything is present, say the letter looks complete and to keep a copy.

Return every one of the seven requirements exactly once.`;

function json(body: AnalyzeResponseBody, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function fail(code: AnalyzeErrorCode, message: string, status: number): Response {
  return json({ ok: false, code, message }, status);
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return fail('invalid-input', 'Use POST.', 405);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return fail(
      'not-configured',
      'ANTHROPIC_API_KEY is not set on the server.',
      503,
    );
  }

  let letterText: string;
  try {
    const body = (await request.json()) as { letterText?: unknown };
    if (typeof body.letterText !== 'string') {
      return fail('invalid-input', 'letterText must be a string.', 400);
    }
    letterText = body.letterText.trim();
  } catch {
    return fail('invalid-input', 'Request body must be JSON.', 400);
  }

  if (letterText.length < MIN_LETTER_CHARS) {
    return fail('invalid-input', 'Paste the full offer letter before checking.', 400);
  }
  if (letterText.length > MAX_LETTER_CHARS) {
    return fail(
      'too-long',
      `This letter is ${letterText.length.toLocaleString()} characters, over the ${MAX_LETTER_CHARS.toLocaleString()} character limit for AI analysis.`,
      413,
    );
  }

  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  const client = new Anthropic({ apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 0 });

  try {
    // Only the letter goes to the model — no profile, internship, or app state.
    const response = await client.messages.parse({
      model,
      max_tokens: 4000,
      system: SYSTEM_PROMPT,
      thinking: { type: 'adaptive' },
      output_config: {
        effort: 'low',
        format: zodOutputFormat(AnalysisSchema),
      },
      messages: [
        {
          role: 'user',
          content: `Offer letter:\n\n<letter>\n${letterText}\n</letter>`,
        },
      ],
    });

    if (response.stop_reason === 'refusal') {
      return fail('upstream-error', 'The model declined to analyze this text.', 502);
    }

    // Re-validate with the shared validator even though the schema constrained
    // the shape — this is the gate the UI depends on.
    const analysis = parseAiAnalysis(response.parsed_output, letterText);
    if (!analysis) {
      return fail('malformed-response', 'The model returned an unusable result.', 502);
    }

    return json({ ok: true, analysis, model }, 200);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return fail('not-configured', 'The configured ANTHROPIC_API_KEY was rejected.', 503);
    }
    if (error instanceof Anthropic.RateLimitError) {
      return fail('rate-limited', 'Rate limited by the Anthropic API.', 429);
    }
    if (error instanceof Anthropic.APIError) {
      return fail('upstream-error', `Anthropic API error (${error.status ?? 'unknown'}).`, 502);
    }
    return fail('upstream-error', 'Could not reach the analysis service.', 502);
  }
}

export const config: Config = {
  path: '/api/analyze-offer-letter',
  rateLimit: { action: 'rate_limit', aggregateBy: 'ip', windowSize: 60, windowLimit: 10 },
};
