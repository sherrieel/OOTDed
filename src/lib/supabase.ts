import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

/**
 * The Supabase client, or null when the app is built without Supabase settings (it then runs on
 * the bundled demo data). The publishable key is safe to ship to browsers: what it can read and
 * write is limited by the row-level security policies in supabase/migrations.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // The app uses hash routes (#/outfit/...), so auth redirects must use ?code= (PKCE),
          // not the implicit flow's #access_token=... fragment.
          flowType: "pkce",
          // Confirmation links are handled in src/auth.tsx so failures get a clear message.
          detectSessionInUrl: false,
        },
      })
    : null;

export const isSupabaseConfigured = supabase !== null;
