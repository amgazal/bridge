import type { BridgeState } from '../types';
import { createPersonalState, EMPTY_OFFER_LETTER } from './initialState';
import { personalSnapshot, type PersonalSnapshot } from '../persistence/codec';
import { sameFields } from '../persistence/repository';
import { forAccount, guestCopy, type GuestCopy } from '../persistence/transfer';
import type {
  LoadedState,
  PersistenceError,
  ProgressRepository,
  Result,
} from '../persistence/repository';

export type SyncStatus = 'saving' | 'saved' | 'pending' | 'failed' | 'conflict';
interface View {
  status: SyncStatus;
  changed?: boolean;
  review?: LoadedState;
  interrupted?: string;
  loadFailed?: boolean;
  reviewFailed?: boolean;
  verified?: string;
  importToken?: string;
  hasProgress?: boolean;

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
  let view: View = {
    status: 'pending',
    state: createPersonalState(repository.owner),
    loading: true,
    session: 0,
  };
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

  // Retain the immutable in-flight payload and request key across ambiguous failures.
  // Later edits coalesce independently in pending until the original receipt returns.
  let attempt: { data: PersonalSnapshot | null; id: string } | undefined;
  let blocked = false;
  let loaded = false;
  let reviewing = false;
  const offline = () =>
    repository.owner && typeof navigator !== 'undefined' && navigator.onLine === false;
  function drain() {
    if (busy || blocked) return;
    if (!attempt && (clearing || pending)) {
      attempt = { data: clearing ? null : pending, id: crypto.randomUUID() };
      if (!clearing) pending = null;
      clearing = false;
    }
    if (!attempt) return;
    if (offline()) {
      publish({ status: 'pending' });
      return;
    }
    const scope = generation;
    const { data, id } = attempt;
    busy = true;
    if (repository.owner) publish({ status: 'saving', error: undefined });
    run<string | null>(
      () => (data ? repository.save(data, revision, id) : clear(id)),
      (result) => {
        busy = false;
        if (scope === generation) {
          if (result.ok) {
            revision = result.value;
            publish({
              status: pending ? 'pending' : 'saved',
              error: undefined,
              hasProgress: !!data,
            });
          } else {
            blocked = !!repository.owner;
            publish({
              status: result.error === 'conflict' ? 'conflict' : 'failed',
              error: result.error,
            });
            if (blocked) return;
          }
        }
        attempt = undefined;
        drain();
      },
    );
  }
  function clear(id: string) {
    const done = (r: Result<void>): Result<null> => (r.ok ? { ok: true, value: null } : r);
    const result = repository.clear(id);
    return result instanceof Promise ? result.then(done) : done(result);
  }
  function retry() {
    if (busy || view.status === 'conflict' || view.status === 'saved') return;
    if (!loaded) {
      load();
      return;
    }
    if (!attempt && !pending) {
      void review();
      return;
    }
    blocked = false;
    drain();
  }
  function adopt(remote: LoadedState) {
    generation++;
    revision = remote.revision;
    repository.accept?.(revision);
    pending = null;
    attempt = undefined;
    blocked = clearing = false;
    loaded = true;
    publish({
      session: view.session + 1,
      interrupted: undefined,
      state: remote.state,
      status: 'saved',
      changed: false,
      review: undefined,
      error: undefined,
      verified: undefined,
      hasProgress: remote.hasProgress,
    });
  }
  async function review() {
    if (!repository.inspect || !loaded || busy || reviewing || personal) return;
    reviewing = true;
    const scope = generation;
    const result = await repository.inspect();
    reviewing = false;
    if (scope !== generation || busy || personal) return;
    if (result.ok) publish({ review: result.value, reviewFailed: false });
    else publish({ reviewFailed: true });
  }
  function resolve(keep: boolean) {
    if (!view.review || busy || personal) return;
    if (!keep) {
      adopt(view.review);
      return;
    }
    revision = view.review.revision;
    // Rebase only after explicit comparison. A new input revision drops stale findings.
    const draft = structuredClone(view.state);
    const saved = [view.review.state.cpt, ...view.review.state.otherInstances];
    for (const item of [draft.cpt, ...draft.otherInstances]) {
      const prior = saved.find((i) => i.instanceId === item.instanceId);
      if (!prior) continue;
      if (
        !sameFields(prior.internship, item.internship) ||
        prior.inputRevision > item.inputRevision ||
        prior.documentRevision > item.documentRevision
      ) {
        item.inputRevision = Math.max(item.inputRevision, prior.inputRevision) + 1;
        item.documentRevision = Math.max(item.documentRevision, prior.documentRevision) + 1;
        item.offerLetter = { ...EMPTY_OFFER_LETTER };
      }
    }
    publish({ state: draft, session: view.session + 1 });
    pending = personalSnapshot(draft);
    attempt = undefined;
    clearing = blocked = false;
    publish({ review: undefined, changed: false, verified: undefined });
    drain();
  }
  async function importGuest(copy: GuestCopy) {
    if (
      !repository.owner ||
      !repository.inspect ||
      busy ||
      personal ||
      pending ||
      attempt ||
      !loaded ||
      view.changed
    )
      return;
    busy = true;
    const scope = generation;
    publish({ loading: true, interrupted: copy.revision, verified: undefined });
    try {
      const data = await forAccount(copy, repository.owner);
      if (scope !== generation || !sameFields(copy, guestCopy())) throw Error();
      const result = await repository.save(data, revision, copy.revision, true);
      if (!result.ok) {
        publish({
          error: result.error,
          status: result.error === 'conflict' ? 'conflict' : 'failed',
        });
        return;
      }
      const read = await repository.inspect();
      if (
        !read.ok ||
        result.value !== read.value.revision ||
        !sameFields(data, personalSnapshot(read.value.state))
      )
        throw Error();
      adopt(read.value);
      publish({ verified: copy.revision, importToken: result.value });
    } catch {
      publish({ status: 'failed', error: 'unavailable' });
    } finally {
      busy = false;
      publish({ loading: false });
    }
  }
  function reset(external = false) {
    generation++;
    pending = null;
    personal = null;
    revision = null;
    attempt = undefined;
    blocked = false;
    clearing = !external;
    publish({ status: 'pending', review: undefined, verified: undefined });
    publish({
      session: view.session + 1,
      state: createPersonalState(repository.owner),
      loading: false,
    });
    drain();
  }

  function load() {
    publish({ loading: true });
    const scope = generation;
    run(
      () => repository.load(),
      (result) => {
        if (scope !== generation) return;
        if (!result.ok) {
          publish({
            loading: false,
            loadFailed: !!repository.owner,
            status: 'failed',
            error: result.error,
          });
          return;
        }
        loaded = true;
        publish({ status: 'saved', loadFailed: false, hasProgress: result.value.hasProgress });
        revision = result.value.revision;
        publish({ state: result.value.state, loading: false, error: result.value.warning });
      },
    );
  }

  return {
    retry,
    review,
    resolve,
    importGuest,
    snapshot: () => view,
    subscribe(notify: () => void) {
      listeners.add(notify);
      const stop = repository.onClear?.(() => reset(true));
      const change = repository.onChange?.(() =>
        publish({ changed: true, verified: undefined, review: undefined }),
      );
      const reconnect = () => {
        if (attempt || !loaded) retry();
      };
      if (repository.owner && typeof window !== 'undefined')
        window.addEventListener('online', reconnect);
      if (!started) {
        started = true;
        load();
      }
      return () => {
        listeners.delete(notify);
        stop?.();
        change?.();
        if (repository.owner && typeof window !== 'undefined')
          window.removeEventListener('online', reconnect);
      };
    },
    update(next: BridgeState) {
      if (
        view.loading ||
        (repository.owner && !loaded) ||
        next === view.state ||
        next.demoMode !== view.state.demoMode ||
        next.profileId !== view.state.profileId
      )
        return;
      publish({ state: next });
      if (next.demoMode) return;
      try {
        pending = personalSnapshot(next);
        if (repository.owner) {
          publish({
            verified: undefined,
            interrupted: undefined,
            review: undefined,
            status: blocked ? view.status : 'pending',
          });
        }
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
