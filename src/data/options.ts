import type { AcademicYear, DegreeLevel } from '../types';

interface Option<T extends string> {
  value: T;
  label: string;
}

export const DEGREE_LEVELS: Option<DegreeLevel>[] = [
  { value: 'bachelors', label: "Bachelor's" },
  { value: 'masters', label: "Master's" },
  { value: 'phd', label: 'PhD / Doctoral' },
  { value: 'other', label: 'Other' },
];

export const ACADEMIC_YEARS: Option<AcademicYear>[] = [
  { value: 'first-year', label: 'First year' },
  { value: 'sophomore', label: 'Sophomore' },
  { value: 'junior', label: 'Junior' },
  { value: 'senior', label: 'Senior' },
  { value: 'masters-1', label: "Master's — year 1" },
  { value: 'masters-2', label: "Master's — year 2" },
  { value: 'doctoral', label: 'Doctoral' },
  { value: 'other', label: 'Other' },
];

export const US_STATES: string[] = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA',
  'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM',
  'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA',
  'WV', 'WI', 'WY',
];

export const IMMIGRATION_STATUSES: string[] = ['F-1', 'J-1', 'Other / not sure'];
