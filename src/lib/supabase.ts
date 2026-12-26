import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const rawUrl = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const rawAnonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();

const hasValidUrl =
  /^https?:\/\//.test(rawUrl) &&
  !rawUrl.includes('YOUR_PROJECT_REF');

const hasValidKey =
  (rawAnonKey.startsWith('sb_publishable_') || rawAnonKey.length >= 20) &&
  !rawAnonKey.includes('YOUR_SUPABASE_ANON_KEY');

export const isSupabaseConfigured = hasValidUrl && hasValidKey;

export const supabaseUrlHost: string | undefined = (() => {
  if (!hasValidUrl) return undefined;
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return undefined;
  }
})();

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const SUPABASE_NOT_CONFIGURED_MESSAGE =
  'Layanan akun dan sinkronisasi online belum aktif pada pratinjau ini.';
