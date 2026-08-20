import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  BridgeState,
  InternshipInfo,
  OfferLetterAnalysis,
  SituationId,
  StudentProfile,
} from '../types';
import { readStorage, writeStorage } from '../utils/storage';
import { BridgeContext, type BridgeContextValue } from './BridgeContext';
import { INITIAL_STATE, hydrate } from './initialState';

const STORAGE_KEY = 'state.v1';

export function BridgeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BridgeState>(() => hydrate(readStorage(STORAGE_KEY, null)));

  // Skip the write on mount so a fresh visit does not immediately create a key.
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    writeStorage(STORAGE_KEY, state);
  }, [state]);

  const setSituation = useCallback((situation: SituationId) => {
    setState((prev) => ({ ...prev, situation }));
  }, []);

  const saveProfile = useCallback((profile: StudentProfile) => {
    setState((prev) => ({ ...prev, profile }));
  }, []);

  const saveInternship = useCallback((internship: InternshipInfo) => {
    setState((prev) => ({ ...prev, internship }));
  }, []);

  const saveOfferLetter = useCallback(
    ({
      text,
      analysis,
      usedDemoLetter,
    }: {
      text: string;
      analysis: OfferLetterAnalysis;
      usedDemoLetter: boolean;
    }) => {
      setState((prev) => ({
        ...prev,
        offerLetter: { text, analysis, usedDemoLetter, analyzedAt: new Date().toISOString() },
      }));
    },
    [],
  );

  const clearOfferLetter = useCallback(() => {
    setState((prev) => ({
      ...prev,
      offerLetter: { text: '', analysis: null, analyzedAt: null, usedDemoLetter: false },
    }));
  }, []);

  const setWorksheetAnswer = useCallback((questionId: string, value: string) => {
    setState((prev) => ({ ...prev, worksheet: { ...prev.worksheet, [questionId]: value } }));
  }, []);

  const toggleAdviserFlag = useCallback((questionId: string) => {
    setState((prev) => ({
      ...prev,
      flaggedForAdviser: prev.flaggedForAdviser.includes(questionId)
        ? prev.flaggedForAdviser.filter((id) => id !== questionId)
        : [...prev.flaggedForAdviser, questionId],
    }));
  }, []);

  const setReviewedRequirements = useCallback((reviewed: boolean) => {
    setState((prev) => ({ ...prev, reviewedRequirements: reviewed }));
  }, []);

  const resetAll = useCallback(() => {
    setState(INITIAL_STATE);
    writeStorage(STORAGE_KEY, INITIAL_STATE);
  }, []);

  const value = useMemo<BridgeContextValue>(
    () => ({
      state,
      setSituation,
      saveProfile,
      saveInternship,
      saveOfferLetter,
      clearOfferLetter,
      setWorksheetAnswer,
      toggleAdviserFlag,
      setReviewedRequirements,
      resetAll,
    }),
    [
      state,
      setSituation,
      saveProfile,
      saveInternship,
      saveOfferLetter,
      clearOfferLetter,
      setWorksheetAnswer,
      toggleAdviserFlag,
      setReviewedRequirements,
      resetAll,
    ],
  );

  return <BridgeContext value={value}>{children}</BridgeContext>;
}
