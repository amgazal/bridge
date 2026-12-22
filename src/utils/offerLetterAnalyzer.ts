import { readiness } from './readiness';
import { OFFER_CHECKS } from '../data/offerCheckDefinitions';
import type {
  CheckStatus,
  InternshipInfo,
  OfferCheckId,
  OfferCheckResult,
  OfferLetterAnalysis,
} from '../types';
import { formatDateLong, parseIsoDate, truncate } from './format';

/**
 * Deterministic, rule-based analysis. No model calls — every result here is
 * reproducible from the pasted text alone, which is what makes it demoable.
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

const STREET_PATTERN = new RegExp(
  `\\b\\d{1,6}\\s+(?:[A-Za-z0-9.'-]+\\s+){0,4}${STREET_SUFFIX}\\b\\.?(?:\\s*,?\\s*(?:suite|ste|floor|fl|unit|apt|#)\\s*[\\w-]+)?`,
  'i',
);

const CITY_STATE_ZIP = /\b[A-Z][A-Za-z.\- ]{2,},\s*(?:[A-Z]{2})\s+\d{5}(?:-\d{4})?\b/;
const STATE_ZIP = /\b[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/;

const CLOSINGS =
  /\b(?:sincerely|best regards|kind regards|warm regards|regards|respectfully|yours truly|cordially)\b/i;

const SIGNATURE_MARKERS = /\b(?:signature|signed|\/s\/|electronically signed|docusign)\b/i;

const SIGNER_TITLE =
  /\b(?:director|manager|recruiter|head of|vp|vice president|chief|officer|partner|founder|ceo|cto|coo|talent|human resources|hr|people operations|principal|lead)\b/i;

const DUTY_MARKERS =
  /\b(?:responsibilit(?:y|ies)|duties|scope of work|you will (?:be responsible|work on|support|help|build|develop|assist|conduct|analyze|design|perform)|your (?:role|work) will include|job description|day[- ]to[- ]day|key tasks|primary tasks|projects? include)\b/i;

const SECTION_HEADINGS =
  /^\s*(?:responsibilities|duties|role|position details|the role|what you.ll do|scope of work|about the role)\s*:?\s*$/gim;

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

// Normalize the supported U.S. document formats without Date's rollover or timezone parsing.
function calendarDate(value?: string): string | null {
  if (!value) return null;
  if (parseIsoDate(value)) return value;
  const parts = value.toLowerCase().replace(/(\d)(st|nd|rd|th)\b/, '$1').split(/[,\s/-]+/);
  if (parts.length !== 3 || parts[2].length !== 4) return null;
  const [first, second, year] = parts;
  const monthNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const named = (name: string) => monthNames.indexOf(name.slice(0, 3)) + 1;
  const month = named(first) || named(second) || Number(first);
  const day = named(second) ? first : second;
  const iso = year + '-' + String(month).padStart(2,'0') + '-' + day.padStart(2,'0');
  return parseIsoDate(iso) ? iso : null;
}

interface Located {
  value: string;
  index: number;
}

/** Finds the first date that appears within `radius` chars after a keyword. */
function findDateNear(text: string, keywords: RegExp, radius = 140): Located | null {
  const keyword = new RegExp(keywords.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = keyword.exec(text)) !== null) {
    const slice = text.slice(match.index, match.index + radius);
    const date = DATE_PATTERN.exec(slice);
    if (date && calendarDate(date[0])) {
      return { value: date[0], index: match.index + date.index };
    }
  }
  return null;
}

function hasVagueNear(text: string, keywords: RegExp, radius = 140): string | null {
  const keyword = new RegExp(keywords.source, 'gi');
  let match: RegExpExecArray | null;
  while ((match = keyword.exec(text)) !== null) {
    const slice = text.slice(match.index, match.index + radius);
    const vague = VAGUE_DATE.exec(slice);
    if (vague) return truncate(slice, 170);
  }
  return null;
}

/* --------------------------------- Rules -------------------------------- */

const startDateRule: Rule = (text) => {
  const keywords = /\b(?:start\w*|begin\w*|commenc\w*|first day|effective)\b/;
  const found = findDateNear(text, keywords);
  if (found) {
    return {
      status: 'present',
      evidence: windowAround(text, found.index),
      note: `Found a specific start date: ${found.value}.`,
    };
  }

  const range = /\bfrom\s+([^,\n]{4,30})\s+(?:to|through|until|–|-)\s+([^,\n.]{4,30})/i.exec(text);
  if (range && calendarDate(DATE_PATTERN.exec(range[1])?.[0])) {
    return {
      status: 'present',
      evidence: truncate(range[0], 180),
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
    /\b(?:end date|ending|conclude\w*|last day|final day|through|until|end of the internship|termination date|will end)\b/;
  const found = findDateNear(text, keywords);
  if (found) {
    return {
      status: 'present',
      evidence: windowAround(text, found.index),
      note: `Found a specific end date: ${found.value}.`,
    };
  }

  const range = /\bfrom\s+([^,\n]{4,30})\s+(?:to|through|until|–|-)\s+([^,\n.]{4,30})/i.exec(text);
  if (range && calendarDate(DATE_PATTERN.exec(range[2])?.[0])) {
    return {
      status: 'present',
      evidence: truncate(range[0], 180),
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

const hoursRule: Rule = (text) => {
  const numeric =
    /\b(\d{1,2})\s*(?:-|–|to)?\s*(\d{1,2})?\s*hours?\s*(?:per|a|each|\/)\s*week\b/i.exec(text) ??
    /\b(?:approximately\s+)?(\d{1,2})\s*hrs?\.?\s*(?:per|a|\/)\s*(?:week|wk)\b/i.exec(text) ??
    /\bweekly\s+(?:commitment|schedule)\s*(?:of|:)?\s*(\d{1,2})\s*hours?\b/i.exec(text);

  if (numeric) {
    return {
      status: 'present',
      evidence: windowAround(text, numeric.index, 60, 90),
      note: `Found a numeric weekly commitment: ${truncate(numeric[0], 60)}.`,
    };
  }

  const descriptive = /\b(?:full[- ]time|part[- ]time|40[- ]hour week)\b/i.exec(text);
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

  // Measure how much prose follows the anchor — a heading with one line under
  // it is not enough for an adviser to judge the academic connection.
  const following = text.slice(anchorIndex, anchorIndex + 900).replace(/\s+/g, ' ').trim();
  const words = following.split(' ').length;

  if (words >= 45) {
    return {
      status: 'present',
      evidence: truncate(following, 200),
      note: 'Found a substantive description of the work.',
    };
  }

  return {
    status: 'unclear',
    evidence: truncate(following, 200),
    note: 'Duties are mentioned but only briefly. Advisers usually want two or three sentences of detail.',
  };
};

const addressRule: Rule = (text) => {
  const street = STREET_PATTERN.exec(text);
  const cityStateZip = CITY_STATE_ZIP.exec(text);
  const stateZip = STATE_ZIP.exec(text);

  if (street && (cityStateZip || stateZip)) {
    const evidence = [street[0], (cityStateZip ?? stateZip)?.[0]].filter(Boolean).join(', ');
    return {
      status: 'present',
      evidence: truncate(evidence, 180),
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

const signatureRule: Rule = (text) => {
  const closing = CLOSINGS.exec(text);
  const explicit = SIGNATURE_MARKERS.exec(text);
  const dated = /\bdate[d]?\s*:?\s*/i.test(text) && DATE_PATTERN.test(text);

  if ((closing || explicit) && SIGNER_TITLE.test(text) && dated) {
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
        !/[.!?]$/.test(line) &&
        !/^(dear|hi|hello|to whom)/i.test(line) &&
        (COMPANY_SUFFIX.test(line) || /^[A-Z][A-Za-z&.,'-]*(?:\s+[A-Z][A-Za-z&.,'-]*){0,4}$/.test(line)),
    );

  const hasContactDetails =
    /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/.test(head) ||
    /\(\d{3}\)\s*\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test(head) ||
    /\bwww\.[\w.-]+\b/.test(head);

  if (headerLine && (COMPANY_SUFFIX.test(headerLine) || hasContactDetails || lines.length > 3)) {
    return {
      status: 'present',
      evidence: truncate(headerLine, 120),
      note: `The document is headed “${truncate(headerLine, 50)}”, which identifies the employer.`,
    };
  }

  if (COMPANY_SUFFIX.test(text)) {
    return {
      status: 'unclear',
      evidence: null,
      note: 'A company name appears in the text, but not as a header — this may be an email body rather than a letter on letterhead.',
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
  const haystack = text.toLowerCase();

  if (internship.employer.trim()) {
    const employer = internship.employer.trim().toLowerCase();
    if (!haystack.includes(employer)) {
      notes.push(
        `You entered “${internship.employer.trim()}” as your employer, but that name does not appear in this letter. Cornell will expect the names to match.`,
      );
    }
  }

  const hoursMatch = /\b(\d{1,2})\s*(?:-|–|to)?\s*(\d{1,2})?\s*hours?\s*(?:per|a|each|\/)\s*week\b/i.exec(text);
  const enteredHours = Number(internship.hoursPerWeek);
  if (hoursMatch && internship.hoursPerWeek && !Number.isNaN(enteredHours)) {
    const letterHours = Number(hoursMatch[2] ?? hoursMatch[1]);
    if (letterHours !== enteredHours) {
      notes.push(
        `The letter says ${letterHours} hours per week, but you entered ${enteredHours}. Use whichever is correct in both places.`,
      );
    }
  }

  const documentDates = new Set(
    Array.from(text.matchAll(new RegExp(DATE_PATTERN.source, 'gi')), match => calendarDate(match[0])),
  );
  for (const [field, label] of [
    ['startDate', 'start date'],
    ['endDate', 'end date'],
  ] as const) {
    const iso = internship[field];
    if (!iso || !parseIsoDate(iso)) continue;
    const long = formatDateLong(iso);
    if (!documentDates.has(iso)) {
      notes.push(
        `You entered ${long} as your ${label}, and that date does not appear in this letter. Double-check which one is right.`,
      );
    }
  }

  return notes;
}

/* -------------------------------- Analyze -------------------------------- */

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

  return {
    ...readiness(checks),
    checks,
    consistencyNotes: compareWithEnteredDetails ? buildConsistencyNotes(text, internship) : [],
    source: 'local',
  };
}
