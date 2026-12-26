import { OFFER_CHECKS } from '../data/offerCheckDefinitions';
import type {
  CheckStatus,
  InternshipInfo,
  OfferCheckId,
  OfferCheckResult,
  OfferLetterAnalysis,
  ReadinessBand,
} from '../types';
import { findDates } from './dates';
import { formatDateLong, parseIsoDate, truncate } from './format';

/**
 * Checks a letter with fixed rules, inside the browser. When a rule isn't sure it
 * should say so: telling a student a missing detail is there costs them weeks.
 * How often it gets that wrong is measured in tests/measure.test.ts.
 */

const MONTH =
  '(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)';

/** "June 8, 2026" | "8 June 2026" | "06/08/2026" | "2026-06-08" */
const DATE_PATTERN = new RegExp(
  `(?:${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}` +
    `|\\d{1,2}\\s+${MONTH},?\\s+\\d{4}` +
    `|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}` +
    `|\\d{4}-\\d{2}-\\d{2})`,
  'i',
);

/** Language that gestures at timing without committing to a date. */
const VAGUE_DATE =
  /\b(?:early|mid|late)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|summer|fall|spring|winter)\b|\b(?:approximately|around|about|roughly|tbd|to be determined|to be confirmed)\b|\b\d{1,2}\s*(?:-|to)?\s*\d{0,2}\s*weeks?\b/i;

const STREET_SUFFIX =
  '(?:street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|way|court|ct|circle|cir|place|pl|plaza|square|sq|parkway|pkwy|highway|hwy|terrace|ter|loop|trail|building|bldg)';

/** "410", "77B" or "One", as in One Liberty Plaza. */
const HOUSE_NUMBER = '(?:\\d{1,6}[A-Za-z]?|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten)';

const STREET_PATTERN = new RegExp(
  `\\b${HOUSE_NUMBER}\\s+(?:[A-Za-z0-9.'-]+\\s+){0,4}${STREET_SUFFIX}\\b\\.?(?:\\s*,?\\s*(?:suite|ste|floor|fl|unit|apt|#)\\s*[\\w-]+)?`,
  'i',
);

const STATE =
  '(?:[A-Z]{2}|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)';

const STATE_ZIP = new RegExp(`\\b${STATE},?\\s+\\d{5}(?:-\\d{4})?\\b`);
const CITY_STATE_ZIP = new RegExp(`\\b[A-Z][A-Za-z.\\- ]{2,},\\s*${STATE_ZIP.source}`);

/** The street, city, state and ZIP together, on one line or two. */
const FULL_ADDRESS = new RegExp(
  `(?<![.\\d])\\b${HOUSE_NUMBER} +[A-Z0-9][\\w.'-]*(?: [\\w.'#-]+){0,6}(?:,|\\n| )[^\\n;:]{0,50}?(?:\\n[^\\n;:]{0,40}?)?[A-Z][A-Za-z.\\- ]{2,}, *${STATE_ZIP.source}`,
);

const CLOSINGS =
  /\b(?:sincerely|best regards|kind regards|warm regards|regards|respectfully|yours truly|cordially|warmly)\b/i;

const SIGNATURE_MARKERS = /\b(?:signature|signed|electronically signed|docusign)\b|\/s\//i;

const SIGNER_TITLE =
  /\b(?:director|manager|recruiter|head of|vp|president|chief|officer|partner|founder|owner|ceo|cto|coo|talent|human resources|hr|people operations|principal|lead|counsel|coordinator|supervisor|specialist|generalist|representative|dean|professor)\b/i;

const DUTY_MARKERS =
  /\b(?:responsibilit(?:y|ies)|duties|scope of work|you(?: will|.ll) (?:\w+ )?(?:be responsible|work on|support|help|assist|build|develop|conduct|analy[sz]e|design|perform|collect|create|prepare|write|test|research|draft|maintain|document)|your (?:role|work|day[- ]to[- ]day work|projects?) (?:will )?(?:include|involve|focus)s?|job description|day[- ]to[- ]day|key tasks|primary tasks|projects? include)\b/i;

/** Words that say what someone does all day. A real description uses several. */
const WORK_VERBS =
  /\b(?:analy[sz]|assembl|assess|assist|automat|build|calculat|check|clean|collect|compar|compil|conduct|coordinat|creat|debug|deploy|design|develop|document|draft|edit|evaluat|forecast|implement|improv|inspect|interview|investigat|maintain|manag|measur|model|monitor|operat|organi[sz]|plan|prepar|present|process|program|record|recommend|report|research|review|run|schedul|shadow|summari[sz]|support|teach|test|track|train|translat|troubleshoot|updat|visuali[sz]|writ)\w*/gi;

const SECTION_HEADINGS =
  /^\s*(?:(?:your |key )?responsibilities|duties|the role|what you.ll do|scope of work|about the role)\s*:?\s*$/gim;

interface RuleOutcome {
  status: CheckStatus;
  evidence: string | null;
  note: string;
}

type Rule = (text: string) => RuleOutcome;

/* ------------------------------- Helpers -------------------------------- */

/**
 * Pulls a readable excerpt around a match. Snaps to word boundaries so quotes
 * never open mid-word ("…d we think you will be…"), and marks each trimmed end
 * with an ellipsis.
 */
function windowAround(text: string, index: number, before = 90, after = 130): string {
  const start = Math.max(0, index - before);
  const end = Math.min(text.length, index + after);
  let slice = text.slice(start, end);

  if (start > 0) {
    const firstBreak = slice.search(/\s/);
    if (firstBreak >= 0) slice = slice.slice(firstBreak + 1);
  }
  if (end < text.length) {
    const lastBreak = slice.search(/\s\S*$/);
    if (lastBreak > 0) slice = slice.slice(0, lastBreak);
  }

  const clean = slice.replace(/\s+/g, ' ').trim();
  return `${start > 0 ? '… ' : ''}${clean}${end < text.length ? ' …' : ''}`;
}

interface Located {
  value: string;
  index: number;
}

/** Things in a letter that have dates of their own: replies, benefits, company history, paperwork. */
const NOT_ABOUT_THE_JOB_DATES =
  /\boffer (?:is|will|remains?|expires?|stands?)\b|\b(?:valid|expires?|deadline|accept(?:ance|ing)?|respond|reply|return(?:ed|ing)?|sign(?:ed|ing)?|countersign\w*|coverage|insur\w+|benefits?|enrol\w*|401\(?k\)?|founded|established|since|holidays?|housing|lease|visa|form|orientation|previous\w*|former\w*|stipend|bonus|projects?)\b/i;

const about = (text: string, from: number, to: number): string => {
  // The sentence the date sits in, so a neighbouring one can't change its meaning.
  const before = text.slice(0, from).search(/(?:[.!?]\s|\n\s*\n)(?![\s\S]*(?:[.!?]\s|\n\s*\n))/);
  return text.slice(before < 0 ? 0 : before + 1, to);
};

/** Finds the first date that follows a keyword in the same sentence and is about the job. */
function findDateNear(text: string, keywords: RegExp, radius = 140): Located | null {
  const keyword = new RegExp(keywords.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = keyword.exec(text)) !== null) {
    const slice = text.slice(match.index, match.index + radius).split(/[.!?]\s|\n\s*\n/)[0];
    const date = DATE_PATTERN.exec(slice);
    if (!date) continue;
    const at = match.index + date.index;
    if (!NOT_ABOUT_THE_JOB_DATES.test(about(text, match.index, at))) return { value: date[0], index: at };
  }
  return null;
}

function hasVagueNear(text: string, keywords: RegExp, radius = 140): string | null {
  const keyword = new RegExp(keywords.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = keyword.exec(text)) !== null) {
    const slice = text.slice(match.index, match.index + radius).split(/[.!?]\s|\n\s*\n/)[0];
    if (VAGUE_DATE.test(slice)) return truncate(slice, 170);
  }
  return null;
}

/** "June 8, 2026 to August 14, 2026", or "June 8 – August 14, 2026" with the year said once. */
const DATE_RANGE = new RegExp(
  `(${DATE_PATTERN.source}|${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?)\\s*(?:to|through|thru|until|till|and|-|–|—)\\s*(${DATE_PATTERN.source})`,
  'i',
);

function findRange(text: string): string | null {
  const range = DATE_RANGE.exec(text);
  return range && !NOT_ABOUT_THE_JOB_DATES.test(about(text, range.index, range.index)) ? range[0] : null;
}

/* --------------------------------- Rules -------------------------------- */

const startDateRule: Rule = (text) => {
  const keywords = /\b(?:start\w*|begin\w*|commenc\w*|first day|join\w*|arriv\w*|report (?:for|to) work)\b/;
  const found = findDateNear(text, keywords);
  if (found) {
    return {
      status: 'present',
      evidence: windowAround(text, found.index),
      note: `Found a specific start date: ${found.value}.`,
    };
  }

  const range = findRange(text);
  if (range) {
    return {
      status: 'present',
      evidence: truncate(range, 180),
      note: 'Found a start date inside a date range.',
    };
  }

  const vague = hasVagueNear(text, keywords);
  if (vague) {
    return {
      status: 'unclear',
      evidence: vague,
      note: 'The letter refers to when you start, but not with a specific calendar date.',
    };
  }

  if (DATE_PATTERN.test(text)) {
    return {
      status: 'unclear',
      evidence: null,
      note: 'The letter contains dates, but none of them are clearly labelled as your start date.',
    };
  }

  return { status: 'missing', evidence: null, note: 'No start date appears in this letter.' };
};

const endDateRule: Rule = (text) => {
  const keywords =
    /\b(?:end|ends|ending|conclud\w*|finish\w*|depart\w*|last day|final day|through|until|termination date|wraps? up)\b/;
  const found = findDateNear(text, keywords);
  if (found) {
    return {
      status: 'present',
      evidence: windowAround(text, found.index),
      note: `Found a specific end date: ${found.value}.`,
    };
  }

  const range = findRange(text);
  if (range) {
    return {
      status: 'present',
      evidence: truncate(range, 180),
      note: 'Found an end date inside a date range.',
    };
  }

  const vague = hasVagueNear(text, keywords);
  if (vague) {
    return {
      status: 'unclear',
      evidence: vague,
      note: 'The duration is described loosely rather than with a final date.',
    };
  }

  const duration = /\b(?:\d{1,2}|ten|twelve|eight)\s*(?:-|–|\s)?\s*weeks?\b/i.exec(text);
  if (duration) {
    return {
      status: 'unclear',
      evidence: truncate(duration[0], 120),
      note: 'The letter gives a length in weeks instead of an exact last day of work.',
    };
  }

  return { status: 'missing', evidence: null, note: 'No end date appears in this letter.' };
};

const COUNT = '(?:\\d{1,2}(?:\\.\\d+)?|four|five|six|seven|eight|nine|ten)';

/** "40 hours per week", "20-25 hours a week", "forty (40) hours each week", "40-hour week". */
const HOURS_PER_WEEK =
  /\b(\d{1,2}(?:\.\d+)?|twenty|thirty|forty)\)?(?:\s*(?:-|–|to)\s*(\d{1,2}))?[\s-]*(?:hours?|hrs?\.?|h)[\s-]*(?:(?:per|a|each|every|\/)\s*(?:week|wk)|weekly|week)\b/i;

const OTHER_WEEKLY_HOURS = [
  // "Your weekly schedule will be 37.5 hours"
  /\bweekly\s+(?:commitment|schedule|hours)\s*(?:is|are|will be|of|:)?\s*(\d{1,2}(?:\.\d+)?)\b/i,
  // "Working hours are 40 per week"
  /\bhours\s*(?:are|will be|is|:|of)\s*(\d{1,2}(?:\.\d+)?)\s*(?:hours\s*)?(?:per|a|each|every)\s*week\b/i,
  // "no more than 20 hours in any week"
  /\b(\d{1,2}) hours in (?:any|a|each) (?:one )?week\b/i,
  // "eight hours a day, five days a week"
  new RegExp(`\\b${COUNT} hours (?:a|per|each) day,?(?: and| for)? ${COUNT} days (?:a|per|each) week\\b`, 'i'),
];

/** Hours that belong to a pay rule or a building, not to the student. */
const NOT_THEIR_HOURS = /\b(?:overtime|in excess of|(?<!no )more than|office is|open|training)\b/i;

const hoursRule: Rule = (text) => {
  const numeric = [HOURS_PER_WEEK, ...OTHER_WEEKLY_HOURS]
    .flatMap((pattern) => [...text.matchAll(new RegExp(pattern.source, 'gi'))])
    .find((match) => !NOT_THEIR_HOURS.test(about(text, match.index, match.index)));

  if (numeric) {
    return {
      status: 'present',
      evidence: windowAround(text, numeric.index, 60, 90),
      note: `Found a numeric weekly commitment: ${truncate(numeric[0], 60)}.`,
    };
  }

  const descriptive = /\b(?:full[- ]time|part[- ]time)\b/i.exec(text);
  if (descriptive) {
    return {
      status: 'unclear',
      evidence: windowAround(text, descriptive.index, 60, 90),
      note: 'The letter says “full-time” or “part-time” but does not state a number of hours.',
    };
  }

  return { status: 'missing', evidence: null, note: 'No weekly hours appear in this letter.' };
};

const dutiesRule: Rule = (text) => {
  SECTION_HEADINGS.lastIndex = 0;
  const heading = SECTION_HEADINGS.exec(text);
  const marker = DUTY_MARKERS.exec(text);
  const anchorIndex = heading?.index ?? marker?.index;

  if (anchorIndex === undefined) {
    return {
      status: 'missing',
      evidence: null,
      note: 'The letter does not describe what you will actually do.',
    };
  }

  // Only the passage itself counts, not the rest of the letter. Under a heading, that's
  // the next paragraph and any bullets.
  const paragraphs = text.slice(anchorIndex).trim().split(/\n\s*\n/);
  let size = heading && paragraphs[0].trim().split(/\s+/).length < 8 ? 2 : 1;
  while (size < paragraphs.length && /^\s*[-•*–]/.test(paragraphs[size])) size += 1;
  const passage = paragraphs.slice(0, size).join(' ').replace(/\s+/g, ' ').trim();
  const verbs = new Set((passage.match(WORK_VERBS) ?? []).map((verb) => verb.slice(0, 4).toLowerCase()));

  if (passage.split(' ').length >= 25 && verbs.size >= 3) {
    return {
      status: 'present',
      evidence: truncate(passage, 200),
      note: 'Found a substantive description of the work.',
    };
  }

  return {
    status: 'unclear',
    evidence: truncate(passage, 200),
    note: 'Duties are mentioned but only briefly. Advisers usually want two or three sentences of detail.',
  };
};

const NOT_THE_WORK_SITE = /\b(?:mail\w*|remote\w*|headquarter\w*|return|send|our \w+ (?:team|office))\b/i;

const addressRule: Rule = (text) => {
  const street = STREET_PATTERN.exec(text);
  const cityStateZip = CITY_STATE_ZIP.exec(text);
  const stateZip = STATE_ZIP.exec(text);

  const full = FULL_ADDRESS.exec(text);

  // A mailing address or another office isn't where the student will work.
  if (full && !NOT_THE_WORK_SITE.test(about(text, full.index, full.index))) {
    return {
      status: 'present',
      evidence: truncate(full[0].replace(/\s+/g, ' '), 180),
      note: 'Found a full U.S. street address.',
    };
  }

  if (street) {
    return {
      status: 'unclear',
      evidence: truncate(street[0], 180),
      note: 'Found a street line, but no city, state, and ZIP code to go with it.',
    };
  }

  if (cityStateZip || stateZip) {
    return {
      status: 'unclear',
      evidence: truncate((cityStateZip ?? stateZip)![0], 180),
      note: 'Found a city, state, or ZIP code, but no street address.',
    };
  }

  const officeMention =
    /\b(?:our|the)\s+([A-Z][A-Za-z ]{2,20})\s+(?:office|campus|site|headquarters|hq)\b/.exec(text);
  if (officeMention) {
    return {
      status: 'missing',
      evidence: truncate(officeMention[0], 120),
      note: `The letter refers to “${truncate(officeMention[0], 40)}” but never gives a street address.`,
    };
  }

  return {
    status: 'missing',
    evidence: null,
    note: 'No U.S. work address appears in this letter.',
  };
};

const lastMatch = (text: string, pattern: RegExp) =>
  [...text.matchAll(new RegExp(pattern.source, 'gi'))].at(-1) ?? null;

const signatureRule: Rule = (text) => {
  const closing = lastMatch(text, CLOSINGS);
  const explicit = lastMatch(text, SIGNATURE_MARKERS);
  // Only what follows the closing counts, so a date or a title in the body can't stand in for one here.
  const block = text.slice((closing ?? explicit)?.index ?? text.length).slice(0, 300);

  // A line left blank for a signature isn't one, and a team can't sign.
  const unsigned = /_{4,}|\bthe [\w ]{2,30} team\b/i.test(block);

  if ((closing || explicit) && !unsigned && SIGNER_TITLE.test(block) && DATE_PATTERN.test(block)) {
    const anchor = closing ?? explicit!;
    return {
      status: 'present',
      evidence: windowAround(text, anchor.index, 20, 170),
      note: 'Found a signature block with a name, a title, and a date.',
    };
  }

  if (closing || explicit) {
    const anchor = closing ?? explicit!;
    return {
      status: 'unclear',
      evidence: windowAround(text, anchor.index, 20, 170),
      note: 'There is a closing, but the signer’s title or the date is not clearly present.',
    };
  }

  return {
    status: 'missing',
    evidence: null,
    note: 'No signature block appears in this letter.',
  };
};

const COMPANY_SUFFIX =
  /\b(?:inc\.?|llc|l\.l\.c\.|corp\.?|corporation|company|co\.|ltd\.?|limited|group|labs|technologies|analytics|partners|associates|holdings|solutions|systems)\b/i;

/**
 * Looks for evidence that this is an employer document rather than a pasted
 * chat message: a company-looking line near the top, or letterhead contact
 * details alongside the employer name.
 */
const employerDocumentRule: Rule = (text) => {
  const head = text.slice(0, 400);
  const lines = head
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const headerLine = lines
    .slice(0, 4)
    .find(
      (line) =>
        line.length <= 70 &&
        (!/[.!?]$/.test(line) || /\b(?:inc|co|corp|ltd|l\.l\.c)\.$/i.test(line)) &&
        !/^(dear|hi|hello|hey|to whom|subject|re:|from:)/i.test(line) &&
        (COMPANY_SUFFIX.test(line) || /^[A-Z][A-Za-z&.,'-]*(?:\s+(?:&|and|of|[A-Z][A-Za-z&.,'-]*)){0,5}$/.test(line)),
    );

  const hasContactDetails =
    /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/.test(head) ||
    /\(\d{3}\)\s*\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test(head) ||
    /\bwww\.[\w.-]+\b/.test(head);

  if (headerLine && (COMPANY_SUFFIX.test(headerLine) || hasContactDetails)) {
    return {
      status: 'present',
      evidence: truncate(headerLine, 120),
      note: `The document is headed “${truncate(headerLine, 50)}”, which identifies the employer.`,
    };
  }

  if (headerLine || COMPANY_SUFFIX.test(text)) {
    return {
      status: 'unclear',
      evidence: null,
      note: 'This might be from the employer, but there’s no clear letterhead with a company name and contact details.',
    };
  }

  return {
    status: 'missing',
    evidence: null,
    note: 'Nothing identifies this as a document from the employer. Cornell will expect an official letter.',
  };
};

const RULES: Record<OfferCheckId, Rule> = {
  'employer-document': employerDocumentRule,
  'start-date': startDateRule,
  'end-date': endDateRule,
  'hours-per-week': hoursRule,
  duties: dutiesRule,
  'employer-address': addressRule,
  signature: signatureRule,
};

/* ------------------------------ Consistency ------------------------------ */

export function buildConsistencyNotes(text: string, internship: InternshipInfo): string[] {
  const notes: string[] = [];
  const haystack = text.toLowerCase().replace(/\s+/g, ' ');
  const datesInLetter = findDates(text);

  if (internship.employer.trim()) {
    const employer = internship.employer.trim().toLowerCase();
    if (!haystack.includes(employer)) {
      notes.push(
        `You entered “${internship.employer.trim()}” as your employer, but that name does not appear in this letter. Cornell will expect the names to match.`,
      );
    }
  }

  const hoursMatch = HOURS_PER_WEEK.exec(text);
  const enteredHours = Number(internship.hoursPerWeek);
  if (hoursMatch && internship.hoursPerWeek && !Number.isNaN(enteredHours)) {
    const letterHours = Number(hoursMatch[2] ?? hoursMatch[1]);
    if (letterHours !== enteredHours) {
      notes.push(
        `The letter says ${letterHours} hours per week, but you entered ${enteredHours}. Use whichever is correct in both places.`,
      );
    }
  }

  for (const [field, label] of [
    ['startDate', 'start date'],
    ['endDate', 'end date'],
  ] as const) {
    const iso = internship[field];
    if (!iso || !parseIsoDate(iso)) continue;
    const long = formatDateLong(iso);
    if (!datesInLetter.includes(iso)) {
      notes.push(
        `You entered ${long} as your ${label}, and that date does not appear in this letter. Double-check which one is right.`,
      );
    }
  }

  return notes;
}

/* -------------------------------- Analyze -------------------------------- */

const SCORE_BY_STATUS: Record<CheckStatus, number> = {
  present: 1,
  unclear: 0.5,
  missing: 0,
};

export function bandFor(score: number): ReadinessBand {
  if (score >= 90) return 'ready';
  if (score >= 60) return 'almost';
  return 'needs-work';
}

export function analyzeOfferLetter(
  rawText: string,
  internship: InternshipInfo,
  /**
   * Skipped for the demo letter — comparing a sample employer against the
   * student's real entries produces noise, not insight.
   */
  compareWithEnteredDetails = true,
): OfferLetterAnalysis {
  const text = rawText.replace(/\r\n/g, '\n');

  const checks: OfferCheckResult[] = OFFER_CHECKS.map((definition) => {
    const outcome = RULES[definition.id](text);
    return { id: definition.id, ...outcome };
  });

  const total = checks.reduce((sum, check) => sum + SCORE_BY_STATUS[check.status], 0);
  const score = Math.round((total / checks.length) * 100);

  return {
    score,
    band: bandFor(score),
    checks,
    presentCount: checks.filter((c) => c.status === 'present').length,
    unclearCount: checks.filter((c) => c.status === 'unclear').length,
    missingCount: checks.filter((c) => c.status === 'missing').length,
    consistencyNotes: compareWithEnteredDetails ? buildConsistencyNotes(text, internship) : [],
    source: 'local',
  };
}
