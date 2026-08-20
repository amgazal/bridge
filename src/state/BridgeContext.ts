import { createContext } from 'react';
import type {
  BridgeState,
  InternshipInfo,
  OfferLetterAnalysis,
  SituationId,
  StudentProfile,
} from '../types';

export interface BridgeContextValue {
  state: BridgeState;
  setSituation: (situation: SituationId) => void;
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
  resetAll: () => void;
}

export const BridgeContext = createContext<BridgeContextValue | null>(null);
