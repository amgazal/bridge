import { createContext } from 'react';
import type { BridgeState, InternshipInfo, OfferLetterAnalysis, StudentProfile } from '../types';
import type { PersistenceError } from '../persistence/repository';
import type { WorkflowId } from '../workflows/types';

export interface LetterSubmission {
  text: string;
  analysis: OfferLetterAnalysis;
  usedDemoLetter: boolean;
}
export interface BridgeContextValue {
  sync: ReturnType<typeof import('./progressSession').progressSession>;
  state: BridgeState;
  setActiveWorkflow: (workflow: WorkflowId) => void;
  saveProfile: (profile: StudentProfile) => void;
  saveInternship: (internship: InternshipInfo) => void;
  beginAnalysis: () => (input: LetterSubmission) => void;
  saveOfferLetter: (input: LetterSubmission) => void;
  resolveQuestion: (id: string) => void;
  clearOfferLetter: () => void;
  setWorksheetAnswer: (questionId: string, value: string) => void;
  toggleAdviserFlag: (questionId: string) => void;
  setReviewedRequirements: (reviewed: boolean) => void;
  /** Loads the fictional demo student and employer. */
  startDemo: () => void;
  storageError: boolean;
  persistenceError?: PersistenceError;
  exitDemo: () => void;
  resetAll: () => void;
}

export const BridgeContext = createContext<BridgeContextValue | null>(null);
