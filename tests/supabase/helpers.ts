import type { Page } from "@playwright/test";
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), "VITE_");
export const SUPABASE_URL = env.VITE_SUPABASE_URL ?? "";
export const SUPABASE_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

export interface RestResult {
  status: number;
  body: unknown;
}

/**
 * Calls the Supabase Data API (PostgREST) as an anonymous visitor, from inside the page so the
 * request is exactly what a browser would send (same key, same CORS rules).
 */
export async function rest(
  page: Page,
  path: string,
  init: { method?: string; body?: unknown; prefer?: string } = {},
): Promise<RestResult> {
  return page.evaluate(
    async ({ url, key, path, init }) => {
      const res = await fetch(`${url}/rest/v1/${path}`, {
        method: init.method ?? "GET",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(init.prefer ? { Prefer: init.prefer } : {}),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
      const text = await res.text();
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        /* not JSON */
      }
      return { status: res.status, body };
    },
    { url: SUPABASE_URL, key: SUPABASE_KEY, path, init },
  );
}

/** PostgREST's "permission denied" (privilege revoked) or an RLS violation. */
export function isDenied(r: RestResult) {
  const code = (r.body as { code?: string } | null)?.code;
  return [401, 403].includes(r.status) && (code === "42501" || code === undefined);
}
