import { createContext } from 'react';
import type { BridgeState, InternshipInfo, OfferLetterAnalysis, StudentProfile } from '../types';
import type { WorkflowId } from '../workflows/types';

export interface BridgeContextValue {
  state: BridgeState;
  setActiveWorkflow: (workflow: WorkflowId) => void;
  saveProfile: (profile: StudentProfile) => void;
  saveInternship: (internship: InternshipInfo) => void;
  saveOfferLetter: (input: {
    text: string;
    analysis: OfferLetterAnalysis;
    usedDemoLetter: boolean;
  }) => void;
  clearOfferLetter: () => void;
  setWorksheetAnswer: (questionId: string, value: string) => void;
  toggleAdviserFlag: (questionId: string) => void;
  setReviewedRequirements: (reviewed: boolean) => void;
  /** Loads the fictional demo student and employer. */
  startDemo: () => void;
  storageError: boolean;
  exitDemo: () => void;
  resetAll: () => void;
}

export const BridgeContext = createContext<BridgeContextValue | null>(null);
