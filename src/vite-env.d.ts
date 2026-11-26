/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** https://<project-ref>.supabase.co. When unset, the app runs on its bundled demo data. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's publishable (public) key. Never put the secret/service_role key here. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
