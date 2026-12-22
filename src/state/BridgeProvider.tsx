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
  return (
    <BridgeContext key={view.session} value={bridge.context(view)}>
      {children}
    </BridgeContext>
  );
}
