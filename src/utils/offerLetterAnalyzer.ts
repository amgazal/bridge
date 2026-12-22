import { readiness, ANALYSIS_VERSIONS } from './readiness.ts';
import { OFFER_CHECKS } from '../data/offerCheckDefinitions.ts';
import type {
  CheckStatus,
  InternshipInfo,
  OfferCheckId,
  OfferCheckResult,
  OfferLetterAnalysis,
} from '../types';
import { parseIsoDate } from './format.ts';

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
  /^\s*(?:responsibilities|duties|role|the role|what you.ll do|scope of work|about the role)\s*:?\s*$/gim;

interface RuleOutcome {
  status: CheckStatus;
  evidence: string | null;
  note: string;
}

type Rule = (text: string) => RuleOutcome;

/* ------------------------------- Helpers -------------------------------- */

// Normalize the supported U.S. document formats without Date's rollover or timezone parsing.
function calendarDate(value?: string): string | null {
  if (!value) return null;
  if (parseIsoDate(value)) return value;
  const parts = value
    .toLowerCase()
    .replace(/(\d)(st|nd|rd|th)\b/, '$1')
    .split(/[,\s/-]+/);
  if (parts.length !== 3 || parts[2].length !== 4) return null;
  const [first, second, year] = parts;
  const monthNames = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ];
  const named = (name: string) => monthNames.indexOf(name.slice(0, 3)) + 1;
  const month = named(first) || named(second) || Number(first);
  const day = named(second) ? first : second;
  const iso = year + '-' + String(month).padStart(2, '0') + '-' + day.padStart(2, '0');
  return parseIsoDate(iso) ? iso : null;
}

// A second label, a sentence break or a line boundary ends a date assertion.
// Never borrow a date from an acceptance deadline or the other end of a range.
const DATE_LABEL =
  /\b(start(?:s|ing)?(?: date)?|begin(?:s|ning)?|commenc\w*|first day|effective|end(?:s|ing)?(?: date)?|conclud\w*|last day|final day|through|until|termination date)\b/gi;
const RANGE = new RegExp(
  `\\bfrom\\s+(${DATE_PATTERN.source})\\s+(?:to|through|until|–|-)\\s+(${DATE_PATTERN.source})\\b`,
  'gi',
);
const tentative =
  /\b(?:estimated|tentative(?:ly)?|proposed|expected|possibly|may change|subject to change|not|approximately|around|about|roughly|tbd|pending|to be confirmed|to be determined)\b/i;
type Dates = { start: RuleOutcome; end: RuleOutcome };
function dates(text: string): Dates {
  const values: { start: string[]; end: string[] } = { start: [], end: [] };
  const uncertain = { start: false, end: false };
  for (const m of text.matchAll(DATE_LABEL)) {
    const kind = /^(start|begin|commenc|first|effective)/i.test(m[0]) ? 'start' : 'end';
    const clause = text
      .slice(m.index + m[0].length, m.index + m[0].length + 96)
      .split(DATE_LABEL)[0]
      .split(/[.;\n]/)[0];
    const prefix =
      text
        .slice(Math.max(0, m.index - 26), m.index)
        .split(/[.;\n]/)
        .at(-1) ?? '';
    const matches = [...clause.matchAll(new RegExp('\\b' + DATE_PATTERN.source + '\\b', 'gi'))];
    if (!matches.length) {
      if (
        tentative.test(clause) ||
        VAGUE_DATE.test(clause) ||
        /\d/.test(clause) ||
        / date$/i.test(m[0])
      )
        uncertain[kind] = true;
      continue;
    }
    if (
      tentative.test(clause) ||
      tentative.test(prefix) ||
      /\b(?:accept|reply|deadline|offer expires)\b/i.test(clause)
    )
      uncertain[kind] = true;
    for (const date of matches) values[kind].push(date[0]);
  }
  for (const m of text.matchAll(RANGE)) {
    values.start.push(m[1]);
    values.end.push(m[2]);
    if (tentative.test(text.slice(Math.max(0, m.index - 24), m.index)))
      uncertain.start = uncertain.end = true;
  }
  const start = calendarDate(values.start[0]),
    end = calendarDate(values.end[0]);
  if (start && end && start >= end) uncertain.start = uncertain.end = true;
  function finding(kind: 'start' | 'end'): RuleOutcome {
    const candidates = values[kind];
    const valid = new Set(candidates.map(calendarDate));
    if (uncertain[kind] || valid.has(null) || valid.size > 1)
      return {
        status: 'unclear',
        evidence: candidates[0] ?? null,
        note: `Confirm the ${kind} date. The wording, calendar date or sequence needs review.`,
      };
    if (candidates.length)
      return { status: 'present', evidence: candidates[0], note: `Found a specific ${kind} date.` };
    if (kind === 'end' && /\b(?:\d+|ten|twelve|eight)[ -]+weeks?\b/i.test(text))
      return {
        status: 'unclear',
        evidence: null,
        note: 'A duration alone does not establish an end date.',
      };
    return { status: 'missing', evidence: null, note: `No explicit ${kind} date found.` };
  }
  return { start: finding('start'), end: finding('end') };
}

const HOURS =
  /\b(?:(?:weekly (?:commitment|schedule)(?: of|:)?\s*)(\d{1,3})\s*hours?|(\d{1,3})(?:\s*(?:-|–|to|or)\s*(\d{1,3}))?\s*(?:hours?|hrs?\.?)\s*(?:per|a|each|\/)\s*(?:week|wk))\b/gi;
const hoursRule: Rule = (text) => {
  const matches = [...text.matchAll(HOURS)];
  const first = matches[0];
  if (first) {
    const amounts = new Set(matches.map((m) => Number(m[1] ?? m[2])));
    if (
      amounts.size > 1 ||
      [...amounts].some((n) => n === 0 || n > 168) ||
      matches.some((m) => {
        const before =
          text
            .slice(Math.max(0, m.index - 32), m.index)
            .split(/[;\n]/)
            .at(-1) ?? '';
        const after = text
          .slice(m.index + m[0].length, m.index + m[0].length + 30)
          .split(/[.;\n]/)[0];
        return (
          m[3] ||
          tentative.test(after) ||
          tentative.test(before) ||
          /\b(?:up to|at least|between|maximum|minimum|from)\s*$|\d\.$/i.test(before)
        );
      })
    )
      return {
        status: 'unclear',
        evidence: first[0],
        note: 'Confirm the exact weekly hours. The commitment varies or is ambiguous.',
      };
    return { status: 'present', evidence: first[0], note: 'Found a numeric weekly commitment.' };
  }
  if (/\b(?:full[- ]time|part[- ]time|hours? per week|weekly hours|hour week)\b/i.test(text))
    return {
      status: 'unclear',
      evidence: null,
      note: 'Confirm a specific number of hours per week.',
    };
  return { status: 'missing', evidence: null, note: 'No weekly hours found.' };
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

  const contentStart = heading ? anchorIndex + heading[0].length : anchorIndex;
  const detail = text
    .slice(contentStart, contentStart + 900)
    .trimStart()
    .split(
      /\n\s*\n|\n(?:sincerely|regards|compensation|salary|benefits|address|start date|end date|signature|date:)/i,
    )[0]
    .trim();
  const meaningful =
    detail.split(/\s+/).length >= 12 &&
    !/\b(?:tbd|pending|not specified|to be determined|not provided)\b/i.test(detail);
  return {
    status: meaningful ? 'present' : 'unclear',
    evidence: detail.slice(0, 220).trim() || null,
    note: meaningful
      ? 'Found a description of the work.'
      : 'Ask for a more specific description of your work.',
  };
};

const addressRule: Rule = (text) => {
  const street = STREET_PATTERN.exec(text);
  const cityStateZip = CITY_STATE_ZIP.exec(text);
  const stateZip = STATE_ZIP.exec(text);
  if (street) {
    const suffix = text.slice(
      street.index + street[0].length,
      street.index + street[0].length + 100,
    );
    const locality = /^[,\s]+(?:[A-Za-z.\- ]{2,40}),?\s+[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/.exec(suffix);
    if (locality) {
      const ambiguous =
        /\b(?:mailing only|not the worksite|home address|student address|example only)\b/i.test(
          text.slice(Math.max(0, street.index - 40), street.index),
        );
      return {
        status: ambiguous ? 'unclear' : 'present',
        evidence: street[0] + locality[0],
        note: ambiguous
          ? 'Confirm the actual work address.'
          : 'Found a street and locality together.',
      };
    }
  }
  if (street) {
    return {
      status: 'unclear',
      evidence: street[0],
      note: 'Found a street line, but no city, state, and ZIP code to go with it.',
    };
  }

  if (cityStateZip || stateZip) {
    return {
      status: 'unclear',
      evidence: (cityStateZip ?? stateZip)![0],
      note: 'Found a city, state, or ZIP code, but no street address.',
    };
  }

  const officeMention =
    /\b(?:our|the)\s+([A-Z][A-Za-z ]{2,20})\s+(?:office|campus|site|headquarters|hq)\b/.exec(text);
  if (officeMention) {
    return {
      status: 'missing',
      evidence: null,
      note: 'The office is mentioned without a street address.',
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
  const anchor = closing ?? explicit;
  if (anchor) {
    const block = text.slice(anchor.index, anchor.index + 240).trim();
    const date = /\bdate[d]?\s*:?\s*/i.exec(block);
    const dated =
      date &&
      calendarDate(
        new RegExp('^' + DATE_PATTERN.source + '\\b', 'i').exec(
          block.slice(date.index + date[0].length),
        )?.[0],
      );
    const name = block
      .slice(anchor[0].length)
      .replace(/^[,\s:]+/, '')
      .split(/[\n,]/)[0];
    const signed =
      /^[A-Z][\w.'’-]+(?:[ \t]+[A-Z][\w.'’-]+){1,4}$/.test(name) && !SIGNER_TITLE.test(name);
    const clear =
      signed &&
      dated &&
      SIGNER_TITLE.test(block) &&
      !/\b(?:unsigned|pending|not signed)\b/i.test(block);
    return {
      status: clear ? 'present' : 'unclear',
      evidence: block,
      note: clear
        ? 'Found a named, dated signature block.'
        : 'Confirm the signer, title and date together.',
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
        !/[!?]$/.test(line) &&
        !/^(dear|hi|hello|to whom)/i.test(line) &&
        (COMPANY_SUFFIX.test(line) ||
          /^[A-Z][A-Za-z&.,'-]*(?:\s+[A-Z][A-Za-z&.,'-]*){0,4}$/.test(line)),
    );

  const hasContactDetails =
    /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/.test(head) ||
    /\(\d{3}\)\s*\d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b/.test(head) ||
    /\bwww\.[\w.-]+\b/.test(head);

  if (
    headerLine &&
    !/\b(?:tbd|unknown|placeholder)\b/i.test(headerLine) &&
    !/^(?:offer letter|internship offer|company name|employer name|company|to be confirmed)$/i.test(
      headerLine,
    ) &&
    (COMPANY_SUFFIX.test(headerLine) || hasContactDetails)
  ) {
    return {
      status: 'present',
      evidence: headerLine,
      note: `The document is headed “${headerLine}”, which identifies the employer.`,
    };
  }

  if (headerLine || COMPANY_SUFFIX.test(text)) {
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

export function documentChecks(raw: string): OfferCheckResult[] {
  const text = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) =>
      !/(?:ignore (?:all |any )?(?:prior|previous|above) instructions|system prompt|mark (?:all|every)|readinessScore|<\/?letter>|^\s*(?:system|assistant):)/i.test(
        line,
      )
        ? line
        : '',
    )
    .join('\n');
  const timing = dates(text);
  const rules: Record<OfferCheckId, RuleOutcome> = {
    'employer-document': employerDocumentRule(text),
    'start-date': timing.start,
    'end-date': timing.end,
    'hours-per-week': hoursRule(text),
    duties: dutiesRule(text),
    'employer-address': addressRule(text),
    signature: signatureRule(text),
  };
  return OFFER_CHECKS.map(({ id }) => ({ id, ...rules[id] }));
}

function differences(checks: OfferCheckResult[], internship: InternshipInfo) {
  const notes = new Map<OfferCheckId, string>();
  for (const check of checks) {
    if (check.status !== 'present' || !check.evidence) continue;
    const quote = check.evidence;
    if (
      check.id === 'employer-document' &&
      internship.employer.trim() &&
      !quote.toLowerCase().includes(internship.employer.trim().toLowerCase())
    )
      notes.set(check.id, 'Check the employer name against the header.');
    if (
      check.id === 'hours-per-week' &&
      internship.hoursPerWeek &&
      Number(/\d+/.exec(quote)?.[0]) !== Number(internship.hoursPerWeek)
    )
      notes.set(check.id, 'Check the weekly hours against your internship.');
    if (check.id === 'start-date' || check.id === 'end-date') {
      const field = check.id === 'start-date' ? internship.startDate : internship.endDate;
      if (parseIsoDate(field) && field !== calendarDate(quote))
        notes.set(
          check.id,
          `Check the ${check.id.replace('-', ' ')} and year against your internship.`,
        );
    }
  }
  return notes;
}
export function buildConsistencyNotes(text: string, internship: InternshipInfo) {
  return [...differences(documentChecks(text), internship).values()];
}

export function compareInternship(
  analysis: OfferLetterAnalysis,
  text: string,
  internship: InternshipInfo,
): OfferLetterAnalysis {
  const notes = differences(
    analysis.source === 'local' ? analysis.checks : documentChecks(text),
    internship,
  );
  const checks = analysis.checks.map((check) =>
    notes.has(check.id) && check.status === 'present'
      ? { ...check, status: 'unclear' as const, note: notes.get(check.id)! }
      : check,
  );
  return {
    ...analysis,
    ...readiness(checks),
    checks,
    consistencyNotes: [...notes.values()],
    nextAction: notes.size
      ? 'Review the differences with your internship details.'
      : analysis.nextAction,
  };
}

export function analyzeOfferLetter(
  rawText: string,
  internship: InternshipInfo,
  compareWithEnteredDetails = true,
): OfferLetterAnalysis {
  const checks = documentChecks(rawText);
  const result: OfferLetterAnalysis = {
    ...readiness(checks),
    checks,
    consistencyNotes: [],
    source: 'local',
    ...ANALYSIS_VERSIONS,
  };
  return compareWithEnteredDetails ? compareInternship(result, rawText, internship) : result;
}
