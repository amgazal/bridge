/**
 * The Bridge workflow model.
 *
 * A workflow is one process a student is trying to get through — accepting an
 * internship, starting a campus job, filing taxes. Everything the product knows
 * about a process lives in its definition, so adding a journey means adding
 * data (and, when it becomes interactive, an engine) rather than adding pages.
 */

import type { BridgeState } from '../types';

/* --------------------------------- Catalog -------------------------------- */

export type WorkflowId =
  | 'cpt'
  | 'campus-job'
  | 'opt'
  | 'graduation'
  | 'travel'
  | 'document-update'
  | 'taxes-first-time'
  | 'tax-document'
  | 'enrollment-change'
  | 'leave-of-absence'
  | 'university-process';

export type WorkflowCategoryId = 'work-career' | 'travel-status' | 'money-taxes' | 'college-life';

export interface WorkflowCategory {
  id: WorkflowCategoryId;
  title: string;
  description: string;
}

/**
 * `available` — fully built and interactive.
 * `preview`   — the pathway and trust model are real; the tooling is not built.
 * `coming-soon` — catalogued only.
 */
export type AvailabilityStatus = 'available' | 'preview' | 'coming-soon';

/* ------------------------------- Trust model ------------------------------ */

/**
 * The three states every piece of information in Bridge falls into. Keeping
 * this a closed union is what stops the product from quietly implying it has
 * decided something only an authority can decide.
 */
export type TrustLevel = 'student-provided' | 'bridge-checked' | 'authority-confirms';

export type AuthorityKind =
  | 'university'
  | 'adviser'
  | 'employer'
  | 'government'
  | 'tax-professional'
  | 'other';

export interface Authority {
  id: string;
  /** Full name, e.g. "Cornell Office of Global Learning — International Services". */
  label: string;
  /** Badge-length name, e.g. "Cornell". */
  shortLabel: string;
  kind: AuthorityKind;
  /** What this authority actually decides. Shown to the student verbatim. */
  decides: string;
}

export interface Source {
  id: string;
  label: string;
  /** Where the student can verify this themselves. */
  detail: string;
  url?: string;
}

/**
 * `core`       — the process cannot proceed without it.
 * `supporting` — useful to have ready, but Bridge does not claim it is required.
 */
export type Necessity = 'core' | 'supporting';

export interface Requirement {
  id: string;
  label: string;
  description: string;
  trust: TrustLevel;
  authorityId?: string;
  necessity: Necessity;
  sourceIds?: string[];
}

/* --------------------------------- Stages --------------------------------- */

export type StageOwner = 'you' | 'employer' | 'authority';

export interface WorkflowStage {
  preparation?: boolean;
  id: string;
  title: string;
  summary: string;
  owner: StageOwner;
  authorityId?: string;
  /** True when a person outside Bridge decides the outcome. */
  requiresAuthorityDecision: boolean;
  requirementIds?: string[];
}

export type StageStatus = 'complete' | 'current' | 'upcoming' | 'needs-attention';

export interface PathwayStage extends WorkflowStage {
  status: StageStatus;
  /** Where this stage stands right now, in one line. */
  detail: string;
  action?: { label: string; to: string };
}

/* ------------------------------- Next action ------------------------------ */

export type NextActionTone = 'action' | 'waiting' | 'done';

export interface NextAction {
  id: string;
  title: string;
  description: string;
  tone: NextActionTone;
  why: string;
  trust: TrustLevel;
  authorityId?: string;
  cta?: { label: string; to: string };
}

/* -------------------------------- Rendering ------------------------------- */

export interface UnderstandPoint {
  title: string;
  body: string;
}

export interface WorkflowTool {
  id: string;
  label: string;
  /** Short nav label used in the masthead. */
  navLabel: string;
  to: string;
  description: string;
}

export interface ProgressReading {
  completed: number;
  total: number;
  label: string;
}

export interface DashboardItem {
  label: string;
  detail: string;
  authorityId?: string;
}

/**
 * The interactive half of a workflow. Only fully-built journeys implement one;
 * preview journeys ship a static `preview` instead.
 */
export interface WorkflowEngine {
  buildPathway(state: BridgeState): PathwayStage[];
  getNextAction(state: BridgeState): NextAction;
  progress(state: BridgeState): ProgressReading;
  /** What is stopping the student from moving forward right now. */
  blockers(state: BridgeState): DashboardItem[];
  /** What Bridge was able to inspect, organize, or compare. */
  checked(state: BridgeState): DashboardItem[];
  /** What an authority has to decide. Bridge never resolves these. */
  authorityItems(state: BridgeState): DashboardItem[];
}

export interface WorkflowDefinition {
  id: WorkflowId;
  title: string;
  /** Short form used in navigation and breadcrumbs. */
  navTitle: string;
  description: string;
  categoryId: WorkflowCategoryId;
  status: AvailabilityStatus;
  /** Where opening this journey takes the student. */
  entryRoute: string;
  tagline?: string;
  /** Shown on preview journeys to set expectations honestly. */
  previewNote?: string;
  stages: WorkflowStage[];
  authorities: Authority[];
  requirements: Requirement[];
  sources: Source[];
  tools: WorkflowTool[];
  understand?: {
    title: string;
    description: string;
    points: UnderstandPoint[];
  };
  engine?: WorkflowEngine;
  /** Static pathway and next action for preview journeys. */
  preview?: {
    stages: PathwayStage[];
    nextAction: NextAction;
  };
}

/* --------------------------------- Helpers -------------------------------- */

export const TRUST_LABEL: Record<TrustLevel, string> = {
  'student-provided': 'You provided',
  'bridge-checked': 'Bridge checked',
  'authority-confirms': 'Authority confirms',
};

export const TRUST_MEANING: Record<TrustLevel, string> = {
  'student-provided': 'Information you entered. Bridge stores it and reuses it, but has not verified it.',
  'bridge-checked':
    'Bridge inspected, organized, or compared this against a known requirement. It is still not an official determination.',
  'authority-confirms':
    'Only a university, adviser, employer, government agency, or other official decision-maker can settle this.',
};

/** Resolves the stages to render, whether the workflow is live or a preview. */
export function resolveStages(
  workflow: WorkflowDefinition,
  state: BridgeState,
): PathwayStage[] {
  if (workflow.engine) return workflow.engine.buildPathway(state);
  if (workflow.preview) return workflow.preview.stages;
  return [];
}

/** Resolves the next action, whether the workflow is live or a preview. */
export function resolveNextAction(
  workflow: WorkflowDefinition,
  state: BridgeState,
): NextAction | null {
  if (workflow.engine) return workflow.engine.getNextAction(state);
  return workflow.preview?.nextAction ?? null;
}

export function findAuthority(
  workflow: WorkflowDefinition,
  authorityId: string | undefined,
): Authority | undefined {
  if (!authorityId) return undefined;
  return workflow.authorities.find((authority) => authority.id === authorityId);
}
