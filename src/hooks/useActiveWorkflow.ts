import { useBridge } from './useBridge';
import { DEFAULT_WORKFLOW_ID, getWorkflow } from '../workflows/registry';
import type { WorkflowDefinition } from '../workflows/types';

interface ActiveWorkflow {
  workflow: WorkflowDefinition;
  /** False when the student has not opened a journey yet. */
  isActive: boolean;
}

/**
 * The journey the student is currently in. Falls back to the flagship workflow
 * so shared screens always have a definition to render against.
 */
export function useActiveWorkflow(): ActiveWorkflow {
  const { state } = useBridge();
  const selected = getWorkflow(state.activeWorkflow);

  return {
    workflow: selected ?? getWorkflow(DEFAULT_WORKFLOW_ID)!,
    isActive: Boolean(selected),
  };
}
