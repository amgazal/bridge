import type { BridgeState } from '../types';
import { createPersonalState } from './initialState';
import { personalSnapshot, type PersonalSnapshot } from '../persistence/codec';
import type { PersistenceError, ProgressRepository, Result } from '../persistence/repository';

interface View {
  state: BridgeState;
  loading: boolean;
  session: number;
  error?: PersistenceError;
}

// Keep local edits synchronous. Remote adapters may reject or complete later.
function run<T>(
  operation: () => Result<T> | Promise<Result<T>>,
  done: (result: Result<T>) => void,
) {
  let result;
  const failed = () => done({ ok: false, error: 'unavailable' });
  try {
    result = operation();
  } catch {
    failed();
    return;
  }
  if (result instanceof Promise) void result.then(done, failed);
  else done(result);
}

/** One writer per session. Coalesce unsent edits and order deletion after any in-flight write. */
export function progressSession(repository: ProgressRepository) {
  let view: View = { state: createPersonalState(repository.owner), loading: true, session: 0 };
  const listeners = new Set<() => void>();
  let started = false;
  let personal: BridgeState | null = null;
  let revision: string | null = null;
  let busy = false;
  let pending: PersonalSnapshot | null = null;
  let clearing = false;
  let generation = 0;

  function publish(update: Partial<View>) {
    view = { ...view, ...update };
    listeners.forEach((notify) => notify());
  }

  function drain() {
    if (busy) return;
    const scope = generation;
    if (clearing) {
      busy = true;
      clearing = false;
      run(
        () => repository.clear(),
        (result) => {
          busy = false;
          if (scope === generation) {
            revision = null;
            publish({ error: result.ok ? undefined : result.error });
          }
          drain();
        },
      );
    } else if (pending) {
      const data = pending;
      pending = null;
      busy = true;
      run(
        () => repository.save(data, revision),
        (result) => {
          busy = false;
          if (scope === generation) {
            if (result.ok) revision = result.value;
            publish({ error: result.ok ? undefined : result.error });
          }
          drain();
        },
      );
    }
  }

  function reset(external = false) {
    generation++;
    pending = null;
    personal = null;
    revision = null;
    clearing = !external;
    publish({ session: view.session + 1, state: createPersonalState(repository.owner), loading: false });
    drain();
  }

  function load() {
    const scope = generation;
    run(
      () => repository.load(),
      (result) => {
        if (scope !== generation) return;
        if (!result.ok) {
          publish({ loading: false, error: result.error });
          return;
        }
        revision = result.value.revision;
        publish({ state: result.value.state, loading: false, error: result.value.warning });
      },
    );
  }

  return {
    snapshot: () => view,
    subscribe(notify: () => void) {
      listeners.add(notify);
      const stop = repository.onClear?.(() => reset(true));
      if (!started) {
        started = true;
        load();
      }
      return () => {
        listeners.delete(notify);
        stop?.();
      };
    },
    update(next: BridgeState) {
      if (
        view.loading ||
        next === view.state ||
        next.demoMode !== view.state.demoMode ||
        next.profileId !== view.state.profileId
      )
        return;
      publish({ state: next });
      if (next.demoMode) return;
      try {
        pending = personalSnapshot(next);
      } catch {
        publish({ error: 'invalid' });
        return;
      }
      drain();
    },
    enterDemo(demo: BridgeState) {
      if (view.loading || personal || !demo.demoMode) return;
      personal = view.state;
      publish({ session: view.session + 1, state: structuredClone(demo) });
    },
    exitDemo() {
      if (!personal) return;
      const state = personal;
      personal = null;
      publish({ session: view.session + 1, state });
    },
    clear: () => reset(),
  };
}
