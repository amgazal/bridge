import type { InternshipInfo, StudentProfile } from '../types';
import { parseIsoDate } from './format';

export type Errors<T> = Partial<Record<keyof T, string>>;

const required = (value: string, message: string): string | undefined =>
  value.trim() ? undefined : message;

export function validateProfile(profile: StudentProfile): Errors<StudentProfile> {
  const errors: Errors<StudentProfile> = {};

  errors.university = required(profile.university, 'Enter your university.');
  errors.immigrationStatus = required(profile.immigrationStatus, 'Select your immigration status.');
  errors.degreeLevel = required(profile.degreeLevel, 'Select your degree level.');
  errors.major = required(profile.major, 'Enter your major or field of study.');
  errors.academicYear = required(profile.academicYear, 'Select your academic year.');

  const semesters = profile.fullTimeSemestersCompleted.trim();
  if (!semesters) {
    errors.fullTimeSemestersCompleted = 'Enter a number, or 0 if you have not completed one yet.';
  } else if (!/^\d{1,2}$/.test(semesters) || Number(semesters) > 20) {
    errors.fullTimeSemestersCompleted = 'Enter a whole number between 0 and 20.';
  }

  if (!profile.expectedGraduation.trim()) {
    errors.expectedGraduation = 'Enter your expected graduation date.';
  } else if (!parseIsoDate(profile.expectedGraduation)) {
    errors.expectedGraduation = 'Enter a valid date.';
  }

  return stripEmpty(errors);
}

export function validateInternship(internship: InternshipInfo): Errors<InternshipInfo> {
  const errors: Errors<InternshipInfo> = {};

  errors.employer = required(internship.employer, 'Enter the employer name.');
  errors.role = required(internship.role, 'Enter your role or job title.');
  errors.addressStreet = required(internship.addressStreet, 'Enter the street address.');
  errors.addressCity = required(internship.addressCity, 'Enter the city.');
  errors.addressState = required(internship.addressState, 'Select the state.');

  const zip = internship.addressZip.trim();
  if (!zip) {
    errors.addressZip = 'Enter the ZIP code.';
  } else if (!/^\d{5}(-\d{4})?$/.test(zip)) {
    errors.addressZip = 'Enter a 5-digit ZIP code.';
  }

  const start = parseIsoDate(internship.startDate);
  const end = parseIsoDate(internship.endDate);

  if (!internship.startDate.trim()) {
    errors.startDate = 'Enter the start date.';
  } else if (!start) {
    errors.startDate = 'Enter a valid date.';
  }

  if (!internship.endDate.trim()) {
    errors.endDate = 'Enter the end date.';
  } else if (!end) {
    errors.endDate = 'Enter a valid date.';
  } else if (start && end <= start) {
    errors.endDate = 'The end date has to be after the start date.';
  }

  const hours = internship.hoursPerWeek.trim();
  if (!hours) {
    errors.hoursPerWeek = 'Enter your hours per week.';
  } else if (!/^\d{1,2}$/.test(hours) || Number(hours) < 1 || Number(hours) > 60) {
    errors.hoursPerWeek = 'Enter a number between 1 and 60.';
  }

  const description = internship.roleDescription.trim();
  if (!description) {
    errors.roleDescription = 'Describe the work in a sentence or two.';
  } else if (description.length < 25) {
    errors.roleDescription = 'Add a little more detail — at least a full sentence.';
  }

  errors.offerLetterReceived = internship.offerLetterReceived
    ? undefined
    : 'Let us know whether you have a written offer letter.';

  return stripEmpty(errors);
}

export function hasErrors<T>(errors: Errors<T>): boolean {
  return Object.keys(errors).length > 0;
}

function stripEmpty<T>(errors: Errors<T>): Errors<T> {
  const result = {} as Errors<T>;
  for (const [key, value] of Object.entries(errors)) {
    if (value) result[key as keyof T] = value as Errors<T>[keyof T];
  }
  return result;
}
