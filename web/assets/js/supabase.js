import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.112.3';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabaseConfig } from './config.js';

let client;

export function getSupabase() {
  if (!hasSupabaseConfig()) {
    throw new Error('Configure SUPABASE_URL e SUPABASE_ANON_KEY em assets/js/config.js.');
  }

  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return client;
}
