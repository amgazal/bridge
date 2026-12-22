import { currentAnalysis, questionState, sameRevision } from '../domain/workflow';
import { z } from 'zod';
import { ACADEMIC_YEARS, DEGREE_LEVELS, IMMIGRATION_STATUSES } from '../data/options';
import {
  EMPTY_INTERNSHIP,
  EMPTY_PROFILE,
  createPersonalState,
  createCptInstance,
  STATE_VERSION,
} from '../state/initialState';
import type { BridgeState, OfferLetterState, CptWorkflowState, WorksheetProgress } from '../types';
import { REQUIREMENT_IDS } from '../types/aiAnalysis';
import { CPT_WORKSHEET_QUESTIONS } from '../workflows/cpt/worksheet';
import { readiness } from '../utils/readiness';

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
const revision = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER - 1);
const id = z.uuid();
const resultSchema = z
  .object({
    analyzedAt: z.iso.datetime(),
    documentRevision: revision.optional(),
    inputRevision: revision.optional(),
    usedDemoLetter: z.boolean(),
    source: z.enum(['local', 'claude']),
    contractVersion: z.literal(2).optional(),
    implementationVersion: z.literal(2).optional(),
    statuses: z.record(z.enum(REQUIREMENT_IDS), z.enum(['present', 'unclear', 'missing'])),
    mismatch: z.boolean(),
  })
  .refine((r) => !!r.contractVersion === !!r.implementationVersion);
const cptSchema = z.object({
  instanceId: id.optional().catch(undefined),
  ownerId: id.optional().catch(undefined),
  definitionId: z.literal('cpt').optional(),
  documentRevision: revision.optional().catch(undefined),
  inputRevision: revision.optional().catch(undefined),
  resolvedQuestions: z.array(z.string().catch('')).catch([]),
  internship: internshipSchema.catch({}),
  worksheet: z.record(z.string(), z.unknown()).catch({}),
  reviewedRequirements: z.boolean().catch(false),
  flaggedForAdviser: z.array(z.string().catch('')).catch([]),
  result: resultSchema.nullish().catch(null),
});
const recordSchema = z.object({
  version: z.literal([1, 2, 3, 4, 5]),
  profileId: id.optional().catch(undefined),
  otherInstances: z.array(z.unknown()).catch([]),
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
    documentRevision: result.documentRevision ?? 0,
    inputRevision: result.inputRevision ?? 0,
    text: '',
    analyzedAt: result.analyzedAt,
    usedDemoLetter: result.usedDemoLetter,
    analysis: {
      ...readiness(checks),
      ...(result.mismatch && checks.every((c) => c.status === 'present')
        ? { band: 'almost' as const }
        : {}),
      checks,
      source: result.source,
      ...(result.contractVersion
        ? {
            contractVersion: result.contractVersion,
            implementationVersion: result.implementationVersion,
          }
        : {}),
      consistencyNotes: result.mismatch
        ? ['Recheck the letter to review differences with your internship.']
        : [],
    },
  };
}

// Project answers and both sets in definition order, regardless of edit order.
function worksheetData(
  raw: Pick<z.infer<typeof cptSchema>, 'worksheet' | 'flaggedForAdviser' | 'resolvedQuestions'>,
) {
  const progress: WorksheetProgress = {
    worksheet: {},
    flaggedForAdviser: [],
    resolvedQuestions: [],
  };
  for (const q of CPT_WORKSHEET_QUESTIONS) {
    const answer = raw.worksheet[q.id];
    if (typeof answer === 'string' && (!q.options || q.options.some((o) => o.value === answer))) {
      progress.worksheet[q.id] = answer;
    }
    if (raw.flaggedForAdviser.includes(q.id)) progress.flaggedForAdviser.push(q.id);
    else if (
      raw.resolvedQuestions.includes(q.id) &&
      questionState(progress, q.id).response === 'answered'
    )
      progress.resolvedQuestions.push(q.id);
  }
  return progress;
}

function readInstance(data: unknown, owner: string, version: number): CptWorkflowState | null {
  const parsed = cptSchema.safeParse(data);
  if (!parsed.success) return null;
  const raw = parsed.data;
  if (version === STATE_VERSION && raw.ownerId && raw.ownerId !== owner) return null;
  const cpt = createCptInstance(owner, version === STATE_VERSION ? raw.instanceId : undefined);
  cpt.internship = { ...EMPTY_INTERNSHIP, ...raw.internship };
  cpt.reviewedRequirements = raw.reviewedRequirements;
  if (version === STATE_VERSION) {
    cpt.inputRevision = raw.inputRevision ?? 0;
    cpt.documentRevision = raw.documentRevision ?? 0;
  } else {
    raw.resolvedQuestions = [];
  }
  Object.assign(cpt, worksheetData(raw));
  // Only v4 introduced sanitized results. Bind those to the initial revision pair.
  if (version >= 4 && raw.result && !raw.result.usedDemoLetter) {
    const result = restoreResult(raw.result);
    if (version === 4) {
      cpt.offerLetter = { ...result, inputRevision: 0, documentRevision: 0 };
    } else if (
      raw.inputRevision !== undefined &&
      raw.documentRevision !== undefined &&
      raw.result.inputRevision !== undefined &&
      raw.result.documentRevision !== undefined &&
      sameRevision(cpt, result)
    )
      cpt.offerLetter = result;
  }
  return cpt;
}

export function hydrate(input: unknown): BridgeState | null {
  const parsed = recordSchema.safeParse(input);
  if (!parsed.success || parsed.data.demoMode) return null;
  const record = parsed.data;
  const state = createPersonalState(
    record.version === STATE_VERSION ? record.profileId : undefined,
  );
  state.activeWorkflow = record.activeWorkflow === 'cpt' ? 'cpt' : null;
  state.profile = { ...EMPTY_PROFILE, ...record.profile };
  state.cpt =
    readInstance(record.version === 1 ? input : record.cpt, state.profileId, record.version) ??
    state.cpt;
  const ids = new Set([state.cpt.instanceId]);
  if (record.version === STATE_VERSION)
    for (const data of record.otherInstances) {
      const item = readInstance(data, state.profileId, record.version);
      if (!item || ids.has(item.instanceId)) continue;
      ids.add(item.instanceId);
      state.otherInstances.push(item);
    }
  return state;
}

function encodeInstance(item: CptWorkflowState) {
  if (item.offerLetter.usedDemoLetter) throw new Error('Sample data cannot be saved');
  const analysis = currentAnalysis(item);
  const result = analysis
    ? resultSchema.parse({
        analyzedAt: item.offerLetter.analyzedAt,
        source: analysis.source,
        ...(analysis.contractVersion
          ? {
              contractVersion: analysis.contractVersion,
              implementationVersion: analysis.implementationVersion,
            }
          : {}),
        usedDemoLetter: false,
        documentRevision: item.documentRevision,
        inputRevision: item.inputRevision,
        statuses: Object.fromEntries(analysis.checks.map((check) => [check.id, check.status])),
        mismatch: analysis.consistencyNotes.length > 0,
      })
    : null;
  // Project fields explicitly. Never copy the in-memory letter or model output.
  return {
    definitionId: item.definitionId,
    instanceId: item.instanceId,
    ownerId: item.ownerId,
    inputRevision: item.inputRevision,
    documentRevision: item.documentRevision,
    internship: internshipSchema.parse(item.internship),
    ...worksheetData(item),
    reviewedRequirements: item.reviewedRequirements,
    result,
  };
}

export function personalSnapshot(state: BridgeState) {
  const items = [state.cpt, ...state.otherInstances];
  if (
    state.demoMode ||
    state.version !== STATE_VERSION ||
    !id.safeParse(state.profileId).success ||
    (state.activeWorkflow !== null && state.activeWorkflow !== 'cpt') ||
    new Set(items.map((i) => i.instanceId)).size !== items.length ||
    items.some(
      (i) =>
        i.ownerId !== state.profileId ||
        i.definitionId !== 'cpt' ||
        !id.safeParse(i.instanceId).success ||
        !revision.safeParse(i.documentRevision).success ||
        !revision.safeParse(i.inputRevision).success,
    )
  ) {
    throw new Error('Invalid personal workflow');
  }
  return {
    version: STATE_VERSION,
    profileId: state.profileId,
    profile: profileSchema.parse(state.profile),
    activeWorkflow: state.activeWorkflow,
    cpt: encodeInstance(state.cpt),
    otherInstances: state.otherInstances.map(encodeInstance),
  };
}
export type PersonalSnapshot = ReturnType<typeof personalSnapshot>;
