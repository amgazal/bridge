import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildDemoState } from '../data/demoScenario';
import type {
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterAnalysis,
  StudentProfile,
} from '../types';
import { clearStorage, readStorage, writeStorage } from '../utils/storage';
import type { WorkflowId } from '../workflows/types';
import { BridgeContext, type BridgeContextValue } from './BridgeContext';
import { INITIAL_STATE, hydrate } from './initialState';

/** The schema version lives inside the payload; this key is stable. */
const STORAGE_KEY = 'state';

/** Earlier builds keyed storage by version. Read them once so data survives. */
const LEGACY_KEYS = ['state.v2'];

/** A student's own work, set aside while they look at the demo. */
const BEFORE_DEMO_KEY = 'before-demo';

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

  const [saveFailed, setSaveFailed] = useState(false);

  // Skip the write on mount so a fresh visit does not immediately create a key.
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setSaveFailed(!writeStorage(STORAGE_KEY, state));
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

  const setPlacementAgreementSigned = useCallback((signed: boolean) => {
    setState((prev) => ({ ...prev, cpt: { ...prev.cpt, placementAgreementSigned: signed } }));
  }, []);

  const setRequest = useCallback((request: CptWorkflowState['request']) => {
    setState((prev) => ({ ...prev, cpt: { ...prev.cpt, request } }));
  }, []);

  const startDemo = useCallback(() => {
    if (!state.demoMode) writeStorage(BEFORE_DEMO_KEY, state);
    setState(buildDemoState());
  }, [state]);

  const exitDemo = useCallback(() => {
    const previous = readStorage<unknown>(BEFORE_DEMO_KEY, null);
    clearStorage(BEFORE_DEMO_KEY);
    setState(hydrate(previous));
  }, []);

  /** Removes everything Bridge has ever written to this browser. */
  const resetAll = useCallback(() => {
    for (const key of [STORAGE_KEY, BEFORE_DEMO_KEY, ...LEGACY_KEYS]) clearStorage(key);
    setState(INITIAL_STATE);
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
      setPlacementAgreementSigned,
      setRequest,
      saveFailed,
      startDemo,
      exitDemo,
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
      setPlacementAgreementSigned,
      setRequest,
      saveFailed,
      startDemo,
      exitDemo,
      resetAll,
    ],
  );

  return <BridgeContext value={value}>{children}</BridgeContext>;
}
