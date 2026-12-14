import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && key);

if (!isSupabaseConfigured) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local.');
}

// Only the publishable (anon) key is ever used in the browser. All access is enforced by RLS.
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const SITE_URL = ((import.meta.env.VITE_SITE_URL as string | undefined) ?? window.location.origin).replace(/\/$/, '');

/** When false (current setting), accounts are created with phone + password and no SMS code.
 *  Must match site_settings 'auth.require_phone_verification' in the database. */
export const REQUIRE_PHONE_VERIFICATION = import.meta.env.VITE_REQUIRE_PHONE_VERIFICATION === 'true';
