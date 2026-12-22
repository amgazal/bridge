import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { browserRepository, type ProgressRepository } from '../persistence/repository';
import { BridgeContext } from './BridgeContext';
import { createBridge } from './createBridge';

export function BridgeProvider({
  children,
  repository,
}: {
  children: ReactNode;
  repository?: ProgressRepository;
}) {
  const [bridge] = useState(() => createBridge(repository ?? browserRepository()));
  const view = useSyncExternalStore(bridge.subscribe, bridge.snapshot);
  if (view.loading) return <p role="status">Loading your progress…</p>;
  if (view.loadFailed)
    return (
      <main className="container page">
        <h1>Account progress unavailable</h1>
        <p role="alert">
          Reconnect to load your saved progress. Editing is paused to protect your account.
        </p>
        <button onClick={() => window.location.reload()}>Retry loading</button>
      </main>
    );
  return (
    <BridgeContext key={view.session} value={bridge.context(view)}>
      {children}
    </BridgeContext>
  );
}
