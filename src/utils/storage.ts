import { z } from 'zod';
import { ACADEMIC_YEARS, DEGREE_LEVELS, IMMIGRATION_STATUSES } from '../data/options';
import {
  EMPTY_INTERNSHIP,
  EMPTY_OFFER_LETTER,
  EMPTY_PROFILE,
  INITIAL_STATE,
  STATE_VERSION,
} from '../state/initialState';
import type { BridgeState, OfferLetterState } from '../types';
import { REQUIREMENT_IDS } from '../types/aiAnalysis';
import { CPT_WORKSHEET_QUESTIONS } from '../workflows/cpt/worksheet';
import { readiness } from './readiness';

export const STORAGE_KEY = 'bridge.state';
const legacyKeys = ['bridge.state.v2', 'bridge.state.v1'];
const keys = [STORAGE_KEY, ...legacyKeys];
const field = z.string().catch('');
const profileSchema = z
  .object({
    university: field,
    major: field,
    expectedGraduation: field,
    fullTimeSemestersCompleted: field,
    immigrationStatus: z.enum(IMMIGRATION_STATUSES).catch(''),
    degreeLevel: z.enum([...DEGREE_LEVELS.map((d) => d.value), '' as const]).catch(''),
    academicYear: z.enum([...ACADEMIC_YEARS.map((y) => y.value), '' as const]).catch(''),
  })
  .partial();
const internshipSchema = z
  .object({
    employer: field,
    role: field,
    addressStreet: field,
    addressCity: field,
    addressState: field,
    addressZip: field,
    startDate: field,
    endDate: field,
    hoursPerWeek: field,
    roleDescription: field,
    offerLetterReceived: z.enum(['yes', 'no', '']).catch(''),
  })
  .partial();
const resultSchema = z.object({
  analyzedAt: z.iso.datetime(),
  usedDemoLetter: z.boolean(),
  source: z.enum(['local', 'claude']),
  statuses: z.record(z.enum(REQUIREMENT_IDS), z.enum(['present', 'unclear', 'missing'])),
  mismatch: z.boolean(),
});
const cptSchema = z.object({
  internship: internshipSchema.catch({}),
  worksheet: z.record(z.string(), z.unknown()).catch({}),
  reviewedRequirements: z.boolean().catch(false),
  flaggedForAdviser: z.array(z.string()).catch([]),
  result: resultSchema.nullish().catch(null),
});
const recordSchema = z.object({
  version: z.literal([1, 2, 3, 4]),
  profile: profileSchema.catch({}),
  activeWorkflow: z.string().nullable().catch(null),
  demoMode: z.boolean().catch(false),
  cpt: z.unknown().optional(),
});

function restoreResult(result: z.infer<typeof resultSchema>): OfferLetterState {
  const checks = REQUIREMENT_IDS.map((id) => ({
    id,
    status: result.statuses[id],
    evidence: null,
    note: 'Saved finding. Check the letter again to see evidence.',
  }));
  return {
    text: '',
    analyzedAt: result.analyzedAt,
    usedDemoLetter: result.usedDemoLetter,
    analysis: {
      ...readiness(checks),
      checks,
      source: result.source,
      consistencyNotes: result.mismatch
        ? ['Recheck the letter to review differences with your internship.']
        : [],
    },
  };
}

export function hydrate(input: unknown): BridgeState {
  const parsed = recordSchema.safeParse(input);
  if (!parsed.success || parsed.data.demoMode) return INITIAL_STATE;
  const record = parsed.data;
  const candidate = cptSchema.safeParse(record.version === 1 ? input : record.cpt);
  const cpt = candidate.success ? candidate.data : cptSchema.parse({});
  const worksheet: Record<string, string> = {};
  const flaggedForAdviser: string[] = [];
  for (const q of CPT_WORKSHEET_QUESTIONS) {
    const answer = cpt.worksheet[q.id];
    if (typeof answer === 'string' && (!q.options || q.options.some((o) => o.value === answer))) {
      worksheet[q.id] = answer;
    }
    if (cpt.flaggedForAdviser.includes(q.id)) flaggedForAdviser.push(q.id);
  }
  return {
    ...INITIAL_STATE,
    activeWorkflow:
      record.activeWorkflow === 'cpt' || (record.version < 4 && record.activeWorkflow)
        ? 'cpt'
        : null,
    profile: { ...EMPTY_PROFILE, ...record.profile },
    cpt: {
      internship: { ...EMPTY_INTERNSHIP, ...cpt.internship },
      worksheet,
      flaggedForAdviser,
      reviewedRequirements: cpt.reviewedRequirements,
      // Legacy results can include raw excerpts and used different scoring rules.
      offerLetter:
        record.version === STATE_VERSION && cpt.result && !cpt.result.usedDemoLetter
          ? restoreResult(cpt.result)
          : EMPTY_OFFER_LETTER,
    },
  };
}

export function readStorage() {
  try {
    for (const key of keys) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      try {
        const state = hydrate(JSON.parse(raw));
        return { state, error: false, discard: state === INITIAL_STATE };
      } catch {
        return { state: INITIAL_STATE, error: false, discard: true };
      }
    }
    return { state: INITIAL_STATE, error: false, discard: false };
  } catch {
    return { state: INITIAL_STATE, error: true, discard: false };
  }
}

function removeKeys(toRemove: string[]) {
  let ok = true;
  for (const key of toRemove) {
    try {
      localStorage.removeItem(key);
    } catch {
      ok = false;
    }
  }
  return ok;
}

export function clearStorage() {
  return removeKeys(keys);
}

export function writeStorage(state: BridgeState) {
  if (state.demoMode) return true;
  const { offerLetter, ...cpt } = state.cpt;
  const { analysis, analyzedAt, usedDemoLetter } = offerLetter;
  // Only closed-set findings can cross the storage boundary. Never persist free-form model output.
  const result = analysis
    ? {
        analyzedAt,
        usedDemoLetter,
        source: analysis.source,
        statuses: Object.fromEntries(analysis.checks.map((check) => [check.id, check.status])),
        mismatch: analysis.consistencyNotes.length > 0,
      }
    : null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, cpt: { ...cpt, result } }));
    return removeKeys(legacyKeys);
  } catch {
    return false;
  }
}
