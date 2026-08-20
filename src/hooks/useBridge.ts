import { useContext } from 'react';
import { BridgeContext, type BridgeContextValue } from '../state/BridgeContext';

export function useBridge(): BridgeContextValue {
  const context = useContext(BridgeContext);
  if (!context) {
    throw new Error('useBridge must be used inside a <BridgeProvider>.');
  }
  return context;
}
