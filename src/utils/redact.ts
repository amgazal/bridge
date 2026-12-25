/**
 * Removes identifiers an offer letter check never needs. Runs in the browser,
 * before a letter leaves the device.
 */
const PATTERNS: [RegExp, string][] = [
  [/\b\d{3}-\d{2}-\d{4}\b/g, '[SSN removed]'],
  [/\bN\d{10}\b/gi, '[SEVIS ID removed]'],
  [/\bA-?\d{8,9}\b/g, '[A-number removed]'],
  [/(\b(?:passport|ssn|social security|visa|i-94|sevis(?: id)?)\s*(?:no\.?|number|#)?\s*(?:is|:|#)\s*)[A-Z0-9-]{6,}/gi, '$1[removed]'],
  [/(\b(?:date of birth|dob|born(?: on)?)\s*:?\s*)(?:[A-Za-z]+\s+\d{1,2},?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})/gi, '$1[removed]'],
];

export function redactIdentifiers(text: string): string {
  return PATTERNS.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}
