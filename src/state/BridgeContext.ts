import { createContext } from 'react';
import type {
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterAnalysis,
  StudentProfile,
} from '../types';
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
  setPlacementAgreementSigned: (signed: boolean) => void;
  setRequest: (request: CptWorkflowState['request']) => void;
  /** True when the browser refused to save, so work would be lost on close. */
  saveFailed: boolean;
  /** Sets the student's own work aside and loads a fictional student. */
  startDemo: () => void;
  /** Puts the student's own work back. */
  exitDemo: () => void;
  resetAll: () => void;
}

export const BridgeContext = createContext<BridgeContextValue | null>(null);
