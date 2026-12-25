import { report } from '../operations';
import { useEffect, useState, type ReactNode } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';
import { BridgeProvider } from '../state/BridgeProvider';
import { supabaseRepository } from '../persistence/supabase';
import type { ProgressRepository } from '../persistence/repository';
import { AccountContext } from './context';

const url = import.meta.env.BRIDGE_PUBLIC_URL;
const key = import.meta.env.BRIDGE_PUBLIC_KEY;
const client = createClient(url, key, {
  auth: { storageKey: 'bridge.auth', detectSessionInUrl: false },
});
const recovery = () =>
  createClient(url, key, {
    auth: {
      storageKey: 'bridge.recovery.' + crypto.randomUUID(),
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

interface Verified {
  email: string;
  signal: AbortSignal;
  db: typeof client;
  repository: ProgressRepository;
}

export default function Accounts({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Verified | 'checking' | 'expired' | null>('checking');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active: AbortController | undefined;
    let identity: string | undefined;
    let token: string | undefined;
    let generation = 0;
    let timeout: number;
    function detach() {
      generation++;
      window.clearTimeout(timeout);
      active?.abort();
      active = undefined;
      identity = token = undefined;
    }
    function expire() {
      report('session', 'action');
      detach();
      setAccount('expired');
    }
    async function check(session: Session) {
      const scope = ++generation;
      const access = session.access_token;
      try {
        const {
          data: { user },
        } = await client.auth.getUser(access);
        if (scope !== generation) return;
        if (
          !user?.email_confirmed_at ||
          !user.email ||
          user.id !== session.user.id ||
          !session.expires_at ||
          session.expires_at * 1000 <= Date.now()
        )
          return expire();
        const bound = createClient(url, key, { accessToken: async () => access });
        const result = await bound.rpc('bridge_active');
        if (scope !== generation) return;
        if (result.data !== true) return expire();
        token = access;
        window.clearTimeout(timeout);
        timeout = window.setTimeout(expire, session.expires_at * 1000 - Date.now());
        if (active && identity === user.id) return;
        identity = user.id;
        active = new AbortController();
        const signal = active.signal;
        const db = createClient(url, key, {
          accessToken: async () => (signal.aborted ? null : token!),
        });
        setAccount({
          email: user.email,
          signal,
          db,
          repository: supabaseRepository(db, user.id, signal, expire),
        });
      } catch {
        if (scope === generation) expire();
      }
    }
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!session) {
        detach();
        setAccount(null);
        return;
      }
      // Refocusing an offline tab must not destroy a verified, unexpired draft.
      if (!navigator.onLine && token === session.access_token && identity === session.user.id)
        return;
      if (
        identity !== session.user.id ||
        (event === 'SIGNED_IN' && token !== session.access_token)
      ) {
        detach();
        setAccount('checking');
      }
      // Keep async SDK calls outside the auth callback and invalidate superseded checks.
      const scope = generation;
      queueMicrotask(() => {
        if (scope === generation) void check(session);
      });
    });
    return () => {
      subscription.unsubscribe();
      detach();
    };
  }, []);
  if (account === 'checking') return <p role="status">Checking your session…</p>;
  if (account === 'expired')
    return (
      <main className="container page">
        <h1>Session unavailable</h1>
        <p>Reconnect and reload to verify your session or sign out.</p>
        <button onClick={() => window.location.reload()}>Reload</button>
        <button
          onClick={async () => setFailed(!!(await client.auth.signOut({ scope: 'local' })).error)}
        >
          Sign out
        </button>
        {failed && <p role="alert">Sign-out failed. Reconnect and try again.</p>}
      </main>
    );
  return (
    <AccountContext
      value={{ client, recovery, email: account?.email, signal: account?.signal, db: account?.db }}
    >
      <BridgeProvider key={account?.repository.owner ?? 'guest'} repository={account?.repository}>
        {children}
      </BridgeProvider>
    </AccountContext>
  );
}
