import { createContext } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Account {
  client: SupabaseClient;
  recovery: () => SupabaseClient;
  email?: string;
  signal?: AbortSignal;
  db?: SupabaseClient;
}
export const AccountContext = createContext<Account | null>(null);
