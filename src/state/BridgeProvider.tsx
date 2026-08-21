import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEMO_STATE } from '../data/demoScenario';
import type { BridgeState, InternshipInfo, OfferLetterAnalysis, StudentProfile } from '../types';
import { readStorage, writeStorage } from '../utils/storage';
import type { WorkflowId } from '../workflows/types';
import { BridgeContext, type BridgeContextValue } from './BridgeContext';
import { INITIAL_STATE, hydrate } from './initialState';

/** The schema version lives inside the payload; this key is stable. */
const STORAGE_KEY = 'state';

/** Earlier builds keyed storage by version. Read them once so data survives. */
const LEGACY_KEYS = ['state.v2'];

function readPersisted(): unknown {
  const current = readStorage<unknown>(STORAGE_KEY, null);
  if (current) return current;
  for (const key of LEGACY_KEYS) {
    const legacy = readStorage<unknown>(key, null);
    if (legacy) return legacy;
  }
  return null;
}

export function BridgeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BridgeState>(() => hydrate(readPersisted()));

  // Skip the write on mount so a fresh visit does not immediately create a key.
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    writeStorage(STORAGE_KEY, state);
  }, [state]);

  const setActiveWorkflow = useCallback((workflow: WorkflowId) => {
    setState((prev) => ({ ...prev, activeWorkflow: workflow }));
  }, []);

  const saveProfile = useCallback((profile: StudentProfile) => {
    setState((prev) => ({ ...prev, profile }));
  }, []);

  const saveInternship = useCallback((internship: InternshipInfo) => {
    setState((prev) => ({ ...prev, cpt: { ...prev.cpt, internship } }));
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
        cpt: {
          ...prev.cpt,
          offerLetter: { text, analysis, usedDemoLetter, analyzedAt: new Date().toISOString() },
        },
      }));
    },
    [],
  );

  const clearOfferLetter = useCallback(() => {
    setState((prev) => ({
      ...prev,
      cpt: {
        ...prev.cpt,
        offerLetter: { text: '', analysis: null, analyzedAt: null, usedDemoLetter: false },
      },
    }));
  }, []);

  const setWorksheetAnswer = useCallback((questionId: string, value: string) => {
    setState((prev) => ({
      ...prev,
      cpt: { ...prev.cpt, worksheet: { ...prev.cpt.worksheet, [questionId]: value } },
    }));
  }, []);

  const toggleAdviserFlag = useCallback((questionId: string) => {
    setState((prev) => ({
      ...prev,
      cpt: {
        ...prev.cpt,
        flaggedForAdviser: prev.cpt.flaggedForAdviser.includes(questionId)
          ? prev.cpt.flaggedForAdviser.filter((id) => id !== questionId)
          : [...prev.cpt.flaggedForAdviser, questionId],
      },
    }));
  }, []);

  const setReviewedRequirements = useCallback((reviewed: boolean) => {
    setState((prev) => ({ ...prev, cpt: { ...prev.cpt, reviewedRequirements: reviewed } }));
  }, []);

  const startDemo = useCallback(() => {
    setState(DEMO_STATE);
    writeStorage(STORAGE_KEY, DEMO_STATE);
  }, []);

  const resetAll = useCallback(() => {
    setState(INITIAL_STATE);
    writeStorage(STORAGE_KEY, INITIAL_STATE);
  }, []);

  const value = useMemo<BridgeContextValue>(
    () => ({
      state,
      setActiveWorkflow,
      saveProfile,
      saveInternship,
      saveOfferLetter,
      clearOfferLetter,
      setWorksheetAnswer,
      toggleAdviserFlag,
      setReviewedRequirements,
      startDemo,
      resetAll,
    }),
    [
      state,
      setActiveWorkflow,
      saveProfile,
      saveInternship,
      saveOfferLetter,
      clearOfferLetter,
      setWorksheetAnswer,
      toggleAdviserFlag,
      setReviewedRequirements,
      startDemo,
      resetAll,
    ],
  );

  return <BridgeContext value={value}>{children}</BridgeContext>;
}
