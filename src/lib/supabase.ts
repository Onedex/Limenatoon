import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const rawUrl = (env.VITE_SUPABASE_URL ?? '').trim();
const rawAnonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();

const hasValidUrl =
  /^https?:\/\//.test(rawUrl) &&
  !rawUrl.includes('YOUR_PROJECT_REF');

const hasValidKey =
  rawAnonKey.length >= 20 &&
  !rawAnonKey.includes('YOUR_SUPABASE_ANON_KEY');

export const isSupabaseConfigured = hasValidUrl && hasValidKey;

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
  'Koneksi Supabase belum dikonfigurasi. Atur VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY untuk mengaktifkan akun & sinkronisasi online.';
