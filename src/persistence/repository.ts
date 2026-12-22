import { createPersonalState, STATE_VERSION } from '../state/initialState';
import type { BridgeState } from '../types';
import { hydrate, personalSnapshot, type PersonalSnapshot } from './codec';

export type PersistenceError = 'invalid' | 'unsupported' | 'unavailable' | 'conflict';
export type Result<T> = { ok: true; value: T } | { ok: false; error: PersistenceError };
type Operation<T> = Result<T> | Promise<Result<T>>;
export interface LoadedState {
  hasProgress?: boolean;
  state: BridgeState;
  revision: string | null;
  warning?: PersistenceError;
}

export interface ProgressRepository {
  readonly owner?: string;
  load(): Operation<LoadedState>;
  save(
    data: PersonalSnapshot,
    expectedRevision: string | null,
    requestId?: string,
    importing?: boolean,
  ): Operation<string>;
  accept?(token: string | null): void;
  inspect?(): Promise<Result<LoadedState>>;
  onChange?(listener: () => void): () => void;
  clear(requestId?: string): Operation<void>;
  onClear?(listener: () => void): () => void;
}

const current = 'bridge.state';
const legacy = ['bridge.state.v2', 'bridge.state.v1'];
const keys = [current, ...legacy];
type Records = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function remove(records: Records, names: string[]): Result<void> {
  let failed = false;
  for (const name of names) {
    try {
      records.removeItem(name);
    } catch {
      failed = true;
    }
  }
  return failed ? { ok: false, error: 'unavailable' } : { ok: true, value: undefined };
}

// A JSON object's property order carries no meaning. Require the same fields and values
// after validation, so malformed inputs cannot be silently repaired on a write.
export function sameFields(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  return (
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(
      ([key, value]) =>
        Object.hasOwn(b, key) && sameFields(value, (b as Record<string, unknown>)[key]),
    )
  );
}

export function validatedSnapshot(data: PersonalSnapshot) {
  try {
    const decoded = hydrate(data);
    if (!decoded) return null;
    const checked = personalSnapshot(decoded);
    return sameFields(checked, data) ? checked : null;
  } catch {
    return null;
  }
}

function localRepository(records: Records): ProgressRepository {
  function store(data: PersonalSnapshot) {
    const revision = crypto.randomUUID();
    records.setItem(current, JSON.stringify({ ...data, revision }));
    return revision;
  }
  return {
    load() {
      try {
        for (const name of keys) {
          const text = records.getItem(name);
          if (text === null) continue;
          let parsed;
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = null;
          }
          if (parsed?.version > STATE_VERSION) return { ok: false, error: 'unsupported' };
          const state = hydrate(parsed);
          if (!state) {
            const cleared = remove(records, keys);
            return { ok: false, error: cleared.ok ? 'invalid' : 'unavailable' };
          }
          const data = personalSnapshot(state);
          let revision = typeof parsed.revision === 'string' ? parsed.revision : null;
          // Rewrite only on migration or repair. Opening another tab must not rotate the token.
          if (!revision || name !== current || JSON.stringify({ ...data, revision }) !== text) {
            try {
              revision = store(data);
            } catch {
              return { ok: true, value: { state, revision, warning: 'unavailable' } };
            }
          }
          const cleanup = remove(records, legacy);
          return {
            ok: true,
            value: { state, revision, warning: cleanup.ok ? undefined : 'unavailable' },
          };
        }
        return { ok: true, value: { state: createPersonalState(), revision: null } };
      } catch {
        return { ok: false, error: 'unavailable' };
      }
    },
    save(data, expected) {
      const checked = validatedSnapshot(data);
      if (!checked) return { ok: false, error: 'invalid' };
      data = checked;
      try {
        const raw = records.getItem(current);
        if (raw !== null) {
          const existing = JSON.parse(raw);
          if (existing.version > STATE_VERSION) return { ok: false, error: 'unsupported' };
          if (existing.revision !== expected || existing.profileId !== data.profileId)
            return { ok: false, error: 'conflict' };
        } else if (expected !== null) return { ok: false, error: 'conflict' };
        return { ok: true, value: store(data) };
      } catch {
        return { ok: false, error: 'unavailable' };
      }
    },
    clear: () => remove(records, keys),
  };
}

export function browserRepository(): ProgressRepository {
  return {
    ...localRepository({
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
      removeItem: (key) => window.localStorage.removeItem(key),
    }),
    onClear(listener) {
      function handle(event: StorageEvent) {
        if ((event.key === current || event.key === null) && event.newValue === null) listener();
      }
      window.addEventListener('storage', handle);
      return () => window.removeEventListener('storage', handle);
    },
  };
}

export function memoryRepository(records = new Map<string, string>()): ProgressRepository {
  return localRepository({
    getItem: (key) => records.get(key) ?? null,
    setItem: (key, value) => {
      records.set(key, value);
    },
    removeItem: (key) => {
      records.delete(key);
    },
  });
}
