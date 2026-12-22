import { expect } from 'vitest';
import type { ProgressRepository, Result } from '../src/persistence/repository';
import { personalSnapshot } from '../src/persistence/codec';
import { createCptInstance } from '../src/state/initialState';
import { selectInstance } from '../src/domain/workflow';
export function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}
export async function independentInstances(repo: ProgressRepository) {
  const first = value(await repo.load());
  expect(first.revision).toBeNull();
  const state = first.state;
  state.cpt.worksheet = { supervisor: 'First', 'academic-connection': 'Example' };
  state.cpt.flaggedForAdviser = ['supervisor', 'work-address'];
  const next = selectInstance(state, createCptInstance(state.profileId));
  next.cpt.worksheet.supervisor = 'Second';
  const token = value(await repo.save(personalSnapshot(next), null));
  const restored = value(await repo.load());
  expect(restored.revision).toBe(token);
  expect(restored.state.cpt.instanceId).toBe(next.cpt.instanceId);
  expect(restored.state.cpt.worksheet.supervisor).toBe('Second');
  expect(restored.state.otherInstances[0].worksheet).toEqual(state.cpt.worksheet);
  expect(restored.state.otherInstances[0].instanceId).toBe(state.cpt.instanceId);
  expect(restored.state.profileId).toBe(state.profileId);
}
