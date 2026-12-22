import type { SupabaseClient } from '@supabase/supabase-js';
import { createPersonalState } from '../state/initialState';
import { hydrate, type PersonalSnapshot } from './codec';
import { validatedSnapshot, type ProgressRepository, type Result } from './repository';

// One instance per verified principal. Never choose the owner from the supplied snapshot.
export function supabaseRepository(
  client: SupabaseClient,
  owner: string,
  signal: AbortSignal,
): ProgressRepository {
  let current: string | null = null;
  let cleared: string | null = null;
  let ready = false;
  const unavailable = { ok: false, error: 'unavailable' } as const;
  const invalid = { ok: false, error: 'invalid' } as const;
  async function call(name: string, params: Record<string, unknown>): Promise<Result<unknown>> {
    if (signal.aborted) return unavailable;
    try {
      const { data, error, status } = await client
        .rpc(name, { actor: owner, ...params })
        .abortSignal(signal);
      if (signal.aborted) return unavailable;
      if (!error) return { ok: true, value: data };
      if (status === 409) return { ok: false, error: 'conflict' };
      if (status === 422 || error.code === '23514') return invalid;
      return unavailable;
    } catch {
      return unavailable;
    }
  }
  async function write(
    payload: PersonalSnapshot | null,
    expected: string | null,
  ): Promise<Result<string>> {
    if (!ready) return unavailable;
    const result = await call('bridge_write', { payload, expected });
    if (!result.ok) return result;
    if (typeof result.value !== 'string') return invalid;
    current = result.value;
    return { ok: true, value: current };
  }
  return {
    owner,
    async load() {
      ready = false;
      const result = await call('bridge_load', {});
      if (!result.ok) return result;
      const row = result.value;
      if (
        !row ||
        typeof row !== 'object' ||
        !('revision' in row) ||
        !('snapshot' in row) ||
        (row.revision !== null && typeof row.revision !== 'string')
      )
        return invalid;
      const state = row.snapshot === null ? createPersonalState(owner) : hydrate(row.snapshot);
      if (!state || state.profileId !== owner) return invalid;
      current = row.revision;
      cleared = null;
      ready = true;
      return { ok: true, value: { state, revision: current } };
    },
    async save(data, expected) {
      const checked = validatedSnapshot(data);
      if (!checked || checked.profileId !== owner) return invalid;
      const result = await write(checked, expected ?? cleared);
      if (result.ok) cleared = null;
      return result;
    },
    async clear() {
      const result = await write(null, current);
      if (!result.ok) {
        ready = false;
        return result;
      }
      cleared = result.value;
      return { ok: true, value: undefined };
    },
  };
}
