import { OFFER_CHECK_BY_ID } from '../data/offerCheckDefinitions';
import type { InternshipInfo, OfferCheckId, OfferLetterAnalysis } from '../types';

const ASK: Record<OfferCheckId, string> = {
  'employer-document': 'The letter on company letterhead, with your legal name and contact details',
  'start-date': 'My exact start date',
  'end-date': 'My exact last day',
  'hours-per-week': 'The number of hours I’ll work each week',
  duties: 'Two or three sentences describing what I’ll be working on',
  'employer-address': 'The full street address where I’ll work, with city, state and ZIP code',
  signature: 'A signature, with the signer’s name, title and the date',
};

export interface EmailDraft {
  subject: string;
  body: string;
}

/** One email that asks for everything the letter is missing. Null when nothing is. */
export function draftEmployerEmail(
  analysis: OfferLetterAnalysis,
  internship: Pick<InternshipInfo, 'role'>,
): EmailDraft | null {
  const gaps = analysis.checks.filter((check) => check.status !== 'present');
  if (gaps.length === 0) return null;
  const role = internship.role.trim();

  return {
    subject: role ? `Updated offer letter for the ${role} role` : 'A small update to my offer letter',
    body: [
      'Hello,',
      '',
      `Thank you again for the offer${role ? ` for the ${role} role` : ''}. I’m looking forward to it.`,
      '',
      'I’m an international student, so my university has to authorize the internship before I can start. It works from the offer letter, and mine needs a little more detail first. Could you send me an updated copy that includes:',
      '',
      ...gaps.map((gap) => `- ${ASK[gap.id] ?? OFFER_CHECK_BY_ID[gap.id].label}`),
      '',
      'The review takes about three weeks, so having this soon would help me start on time.',
      '',
      'Thank you,',
      '[Your name]',
    ].join('\n'),
  };
}
