import type { OfferCheckDefinition, OfferCheckId } from '../types';

export const OFFER_CHECKS: OfferCheckDefinition[] = [
  {
    id: 'employer-document',
    label: 'Identifiable employer document',
    askLabel: 'company letterhead',
    whyItMatters:
      'The letter has to be recognizable as coming from the employer, with letterhead, the company name and contact details. It can’t be an informal email body.',
    howToFix:
      'Ask for the offer on company letterhead, with the employer’s full legal name and address in the header.',
    critical: true,
  },
  {
    id: 'start-date',
    label: 'Internship start date',
    whyItMatters:
      'A CPT request is authorized for an exact date range. Without a specific start date there is nothing to authorize.',
    howToFix:
      'Ask your recruiter to state an exact start date, for example "Your start date will be June 2, 2026."',
    critical: true,
  },
  {
    id: 'end-date',
    label: 'Internship end date',
    whyItMatters:
      'The end date sets the last day you are permitted to work. Open-ended offers cannot be processed.',
    howToFix: 'Ask for an explicit last day of employment rather than "approximately 12 weeks".',
    critical: true,
  },
  {
    id: 'hours-per-week',
    label: 'Hours per week',
    whyItMatters:
      'Part-time and full-time training are treated as different categories, so the letter has to be numeric.',
    howToFix: 'Ask for a number, for example "40 hours per week", not just "full-time".',
    critical: true,
  },
  {
    id: 'duties',
    label: 'Duties and responsibilities',
    whyItMatters:
      'Your adviser reads the duties to confirm the work relates to your field of study.',
    howToFix:
      'Ask for two or three sentences describing the actual work, not only the job title.',
    critical: true,
  },
  {
    id: 'employer-address',
    label: 'Employer U.S. street address',
    askLabel: 'full U.S. street address',
    whyItMatters:
      'Authorization is tied to a physical work location, so a full street address is required. A city or an office nickname is not enough.',
    howToFix:
      'Ask for the full street address of the site where you will work, including street number, city, state, and ZIP code.',
    critical: true,
  },
  {
    id: 'signature',
    label: 'Signature and date',
    whyItMatters:
      'The letter has to be an official document from the employer, signed by someone authorized to make the offer.',
    howToFix: 'Ask for a signed copy on company letterhead with the signer’s name, title, and date.',
    critical: false,
  },
];

/** For use inside a sentence. Keeps "U.S." as it is. */
export const inSentence = (label: string) => label.charAt(0).toLowerCase() + label.slice(1);

export const OFFER_CHECK_BY_ID: Record<OfferCheckId, OfferCheckDefinition> = OFFER_CHECKS.reduce(
  (acc, check) => {
    acc[check.id] = check;
    return acc;
  },
  {} as Record<OfferCheckId, OfferCheckDefinition>,
);
