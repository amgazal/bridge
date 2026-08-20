/**
 * Shared domain types for Bridge.
 *
 * Form values are stored as strings (the shape the inputs produce) and parsed
 * at the edges. That keeps persistence trivial and avoids `number | ''` unions
 * leaking through every component.
 */

/* ---------------------------------- Situations --------------------------------- */

export type SituationId = 'internship-offer' | 'travel' | 'graduation' | 'university-process';

export type SituationStatus = 'available' | 'coming-soon';

export interface Situation {
  id: SituationId;
  title: string;
  description: string;
  status: SituationStatus;
  /** Route to open when the situation is available. */
  route?: string;
}

/* ----------------------------------- Profile ----------------------------------- */

export type DegreeLevel = 'bachelors' | 'masters' | 'phd' | 'other';

export type AcademicYear =
  | 'first-year'
  | 'sophomore'
  | 'junior'
  | 'senior'
  | 'masters-1'
  | 'masters-2'
  | 'doctoral'
  | 'other';

export interface StudentProfile {
  university: string;
  immigrationStatus: string;
  degreeLevel: DegreeLevel | '';
  major: string;
  academicYear: AcademicYear | '';
  /** Kept as a string so the number input can be empty. */
  fullTimeSemestersCompleted: string;
  expectedGraduation: string;
}

/* ---------------------------------- Internship --------------------------------- */

export type YesNo = 'yes' | 'no';

export interface InternshipInfo {
  employer: string;
  role: string;
  addressStreet: string;
  addressCity: string;
  addressState: string;
  addressZip: string;
  startDate: string;
  endDate: string;
  hoursPerWeek: string;
  roleDescription: string;
  offerLetterReceived: YesNo | '';
}

/* -------------------------------- Offer letter --------------------------------- */

export type CheckStatus = 'present' | 'unclear' | 'missing';

export type OfferCheckId =
  | 'start-date'
  | 'end-date'
  | 'hours-per-week'
  | 'duties'
  | 'employer-address'
  | 'signature';

export interface OfferCheckDefinition {
  id: OfferCheckId;
  label: string;
  /** Reads naturally inside "Ask your employer to add the …". */
  askLabel?: string;
  /** Why a CPT request typically depends on this line item. */
  whyItMatters: string;
  /** Concrete ask the student can send to their employer. */
  howToFix: string;
  critical: boolean;
}

export interface OfferCheckResult {
  id: OfferCheckId;
  status: CheckStatus;
  /** Text pulled from the letter that triggered the result, if any. */
  evidence: string | null;
  note: string;
}

export type ReadinessBand = 'ready' | 'almost' | 'needs-work';

export interface OfferLetterAnalysis {
  score: number;
  band: ReadinessBand;
  checks: OfferCheckResult[];
  presentCount: number;
  unclearCount: number;
  missingCount: number;
  /** Cross-checks against what the student typed into Bridge. */
  consistencyNotes: string[];
}

export interface OfferLetterState {
  text: string;
  analyzedAt: string | null;
  analysis: OfferLetterAnalysis | null;
  usedDemoLetter: boolean;
}

/* ---------------------------------- Worksheet ---------------------------------- */

export type WorksheetFieldType = 'text' | 'textarea' | 'date' | 'select' | 'radio';

export interface WorksheetOption {
  value: string;
  label: string;
}

export interface WorksheetGuidance {
  whatItMeans: string;
  whyNeeded: string;
  whereToFind: string;
  cornellConfirmation: string | null;
}

export interface WorksheetQuestion {
  id: string;
  label: string;
  helper?: string;
  type: WorksheetFieldType;
  options?: WorksheetOption[];
  placeholder?: string;
  required: boolean;
  /** A Cornell staff member has to confirm or decide this item. */
  needsUniversityConfirmation: boolean;
  guidance: WorksheetGuidance;
  /** Pulls a suggested answer out of what the student already gave Bridge. */
  prefill?: (context: PrefillContext) => string | null;
  prefillSource?: string;
}

export interface WorksheetSection {
  id: string;
  title: string;
  description: string;
  questions: WorksheetQuestion[];
}

export interface PrefillContext {
  profile: StudentProfile;
  internship: InternshipInfo;
}

export type WorksheetAnswers = Record<string, string>;

/* ----------------------------------- Pathway ----------------------------------- */

export type StageStatus = 'complete' | 'current' | 'upcoming' | 'needs-attention';

export type StageOwner = 'you' | 'employer' | 'cornell';

export interface PathwayStageDefinition {
  id: string;
  title: string;
  summary: string;
  owner: StageOwner;
  /** True when a person at Cornell — not Bridge — decides the outcome. */
  requiresHumanApproval: boolean;
}

export interface PathwayStage extends PathwayStageDefinition {
  status: StageStatus;
  /** One line about where this stage stands right now. */
  detail: string;
  action?: {
    label: string;
    to: string;
  };
}

/* --------------------------------- Next action --------------------------------- */

export type NextActionTone = 'action' | 'waiting' | 'done';

export interface NextAction {
  id: string;
  title: string;
  description: string;
  tone: NextActionTone;
  /** What this unblocks — shown as supporting context, not filler. */
  why: string;
  cta?: {
    label: string;
    to: string;
  };
}

/* ------------------------------- Progress summary ------------------------------ */

export interface ProgressSummary {
  completed: number;
  total: number;
  isComplete: boolean;
  missingLabels: string[];
}

/* ------------------------------- Persisted state ------------------------------- */

export interface BridgeState {
  version: number;
  situation: SituationId | null;
  profile: StudentProfile;
  internship: InternshipInfo;
  offerLetter: OfferLetterState;
  worksheet: WorksheetAnswers;
  reviewedRequirements: boolean;
  /** Worksheet question ids the student flagged to raise with an adviser. */
  flaggedForAdviser: string[];
}
