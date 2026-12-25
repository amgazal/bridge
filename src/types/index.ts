/**
 * Domain types for Bridge.
 *
 * Form values are stored as strings (the shape the inputs produce) and parsed
 * at the edges. That keeps persistence trivial and avoids `number | ''` unions
 * leaking through every component.
 *
 * Workflow/process types live in `src/workflows/types.ts`.
 */

import type { WorkflowId } from '../workflows/types';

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

/** Shared across every journey — this is the student, not the process. */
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

/* ------------------------------ Document checking ------------------------------ */

export type CheckStatus = 'present' | 'unclear' | 'missing';

export type OfferCheckId =
  | 'employer-document'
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
  /** Why the process typically depends on this line item. */
  whyItMatters: string;
  /** Concrete ask the student can send to their employer. */
  howToFix: string;
  critical: boolean;
}

export interface OfferCheckResult {
  id: OfferCheckId;
  status: CheckStatus;
  /** Text pulled from the document that triggered the result, if any. */
  evidence: string | null;
  note: string;
  /** Result-specific fix. Falls back to the definition's generic guidance. */
  actionNeeded?: string | null;
}

export type ReadinessBand = 'ready' | 'almost' | 'needs-work';

/** Which engine produced a result — surfaced in the UI, never inferred. */
export type AnalysisSource = 'claude' | 'local';

export interface OfferLetterAnalysis {
  score: number;
  band: ReadinessBand;
  checks: OfferCheckResult[];
  presentCount: number;
  unclearCount: number;
  missingCount: number;
  /** Cross-checks against what the student typed into Bridge. */
  consistencyNotes: string[];
  source: AnalysisSource;
  /** Model id when `source` is `claude`. */
  model?: string;
  /** Why the local checker ran instead of Claude. */
  fallbackReason?: string;
  /** Model-written overview. Only present for `claude` results. */
  summary?: string;
  /** The single strongest next action. Only present for `claude` results. */
  nextAction?: string;
}

export interface OfferLetterState {
  text: string;
  analyzedAt: string | null;
  analysis: OfferLetterAnalysis | null;
  usedDemoLetter: boolean;
}

/* ------------------------------- Guided forms ---------------------------------- */

export type GuidedFieldType = 'text' | 'textarea' | 'date' | 'select' | 'radio';

export interface GuidedOption {
  value: string;
  label: string;
}

/** The four explanations shown behind a single "Need help?" action. */
export interface GuidedGuidance {
  whatItMeans: string;
  whyNeeded: string;
  whereToFind: string;
  authorityConfirmation: string | null;
}

export interface GuidedQuestion {
  id: string;
  label: string;
  helper?: string;
  type: GuidedFieldType;
  options?: GuidedOption[];
  placeholder?: string;
  required: boolean;
  /** `supporting` questions are useful to prepare but not claimed as required. */
  necessity: 'core' | 'supporting';
  /** An authority — not Bridge — settles this item. */
  needsAuthorityConfirmation: boolean;
  guidance: GuidedGuidance;
  /** Suggests an answer from information the student already gave Bridge. */
  prefill?: (context: PrefillContext) => string | null;
  prefillSource?: string;
}

export interface GuidedSection {
  id: string;
  title: string;
  description: string;
  questions: GuidedQuestion[];
}

export interface PrefillContext {
  profile: StudentProfile;
  internship: InternshipInfo;
}

export type GuidedAnswers = Record<string, string>;

/* ------------------------------- Progress summary ------------------------------ */

export interface ProgressSummary {
  completed: number;
  total: number;
  isComplete: boolean;
  missingLabels: string[];
}

/* ------------------------------- Persisted state ------------------------------- */

/** Everything the CPT journey collects. Each future journey gets its own slice. */
export interface CptWorkflowState {
  internship: InternshipInfo;
  offerLetter: OfferLetterState;
  worksheet: GuidedAnswers;
  reviewedRequirements: boolean;
  /** The CPT placement agreement is signed by the employer, adviser and student. */
  placementAgreementSigned: boolean;
  /** Where the official request stands, as the student reports it. */
  request: 'preparing' | 'submitted' | 'approved';
  /** Question ids the student flagged to raise with an adviser. */
  flaggedForAdviser: string[];
}

export interface BridgeState {
  version: number;
  activeWorkflow: WorkflowId | null;
  demoMode: boolean;
  /** Shared student information, reused by every journey. */
  profile: StudentProfile;
  cpt: CptWorkflowState;
}
