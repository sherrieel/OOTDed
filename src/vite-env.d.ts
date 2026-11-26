/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** https://<project-ref>.supabase.co. When unset, the app runs on its bundled demo data. */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's publishable (public) key. Never put the secret/service_role key here. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /**
   * Optional shared demo account for instructors: shows "Explore with the demo account" on the
   * log-in screen. These end up in the public JavaScript, so use a demo-only password.
   */
  readonly VITE_DEMO_EMAIL?: string;
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
