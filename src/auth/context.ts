import { createContext } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Account {
  client: SupabaseClient;
  recovery: () => SupabaseClient;
  email?: string;
}
export const AccountContext = createContext<Account | null>(null);
