import { parseIsoDate } from './format';

export function toIso(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  date.setDate(date.getDate() + days);
  return toIso(date);
}

/** Counts back over weekdays. University holidays are not included. */
export function subtractBusinessDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  let left = days;
  while (left > 0) {
    date.setDate(date.getDate() - 1);
    const weekday = date.getDay();
    if (weekday !== 0 && weekday !== 6) left -= 1;
  }
  return toIso(date);
}

export function daysBetween(fromIso: string, toIsoDate: string): number {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIsoDate);
  if (!from || !to) return 0;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

/**
 * True when any part of the range falls in the middle of a semester. The edges
 * of a term move every year, so this only looks at months that are always
 * inside one: September to November and February to April.
 */
export function overlapsSemester(startIso: string, endIso: string): boolean {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end || end < start) return false;
  for (let year = start.getFullYear(); year <= end.getFullYear(); year += 1) {
    for (const [from, to] of [
      [new Date(year, 1, 1), new Date(year, 3, 30)],
      [new Date(year, 8, 1), new Date(year, 10, 30)],
    ]) {
      if (start <= to && end >= from) return true;
    }
  }
  return false;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Every calendar date written in a text, in any common format, as ISO dates. */
export function findDates(text: string): string[] {
  const found = new Set<string>();
  const add = (year: string, month: number, day: string) => {
    const full = year.length === 2 ? `20${year}` : year;
    const iso = `${full}-${String(month).padStart(2, '0')}-${day.padStart(2, '0')}`;
    if (parseIsoDate(iso)) found.add(iso);
  };
  const name = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  for (const m of text.matchAll(new RegExp(`\\b${name}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`, 'gi')))
    add(m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]);
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${name},?\\s+(\\d{4})`, 'gi')))
    add(m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]);
  for (const m of text.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/g))
    add(m[3], Number(m[1]), m[2]);
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(m[1], Number(m[2]), m[3]);
  return [...found];
}
