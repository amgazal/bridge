import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEMO_STATE } from '../data/demoScenario';
import type { BridgeState, InternshipInfo, OfferLetterAnalysis, StudentProfile } from '../types';
import { clearStorage, readStorage, STORAGE_KEY, writeStorage } from '../utils/storage';
import type { WorkflowId } from '../workflows/types';
import { BridgeContext, type BridgeContextValue } from './BridgeContext';
import { EMPTY_OFFER_LETTER, INITIAL_STATE } from './initialState';

export function BridgeProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readStorage);
  const [state, setState] = useState(initial.state);
  const [session, setSession] = useState(0);
  const generation = useRef(0);
  const [storageError, setStorageError] = useState(initial.error);
  const personal = useRef<BridgeState | null>(null);

  useEffect(() => {
    if (state.demoMode) return;
    if (state === INITIAL_STATE && !(initial.discard && session === 0)) return;
    const ok = state === INITIAL_STATE ? clearStorage() : writeStorage(state);
    // Storage is external to React. Surface the actual write result only on transitions.
    // oxlint-disable-next-line react/set-state-in-effect
    setStorageError(!ok);
  }, [initial.discard, session, state]);

  // Remount forms and cancel requests when changing the entire session.
  const replaceSession = useCallback((next: BridgeState) => {
    setSession(++generation.current);
    setState(next);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if ((event.key === STORAGE_KEY || event.key === null) && event.newValue === null) {
        personal.current = null;
        replaceSession(INITIAL_STATE);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [replaceSession]);

  const setActiveWorkflow = useCallback((workflow: WorkflowId) => {
    setState((prev) => ({ ...prev, activeWorkflow: workflow }));
  }, []);

  const saveProfile = useCallback((profile: StudentProfile) => {
    setState((prev) => ({ ...prev, activeWorkflow: 'cpt', profile }));
  }, []);

  const saveInternship = useCallback((internship: InternshipInfo) => {
    setState((prev) => {
      const changed = (Object.keys(internship) as (keyof InternshipInfo)[]).some(
        (key) => internship[key] !== prev.cpt.internship[key],
      );
      return changed
        ? { ...prev, cpt: { ...prev.cpt, internship, offerLetter: EMPTY_OFFER_LETTER } }
        : prev;
    });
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
      if (generation.current !== session) return;
      setState((prev) => ({
        ...prev,
        cpt: {
          ...prev.cpt,
          offerLetter: { text, analysis, usedDemoLetter, analyzedAt: new Date().toISOString() },
        },
      }));
    },
    [session],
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
    if (!state.demoMode) personal.current = state;
    replaceSession(DEMO_STATE);
  }, [state, replaceSession]);

  const exitDemo = useCallback(() => {
    replaceSession(personal.current ?? INITIAL_STATE);
    personal.current = null;
  }, [replaceSession]);

  const resetAll = useCallback(() => {
    personal.current = null;
    replaceSession(INITIAL_STATE);
    setStorageError(!clearStorage());
  }, [replaceSession]);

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
      exitDemo,
      storageError,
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
      exitDemo,
      storageError,
      resetAll,
    ],
  );

  return (
    <BridgeContext key={session} value={value}>
      {children}
    </BridgeContext>
  );
}
