import type { Page } from "@playwright/test";
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), ["VITE_", "E2E_"]);
export const SUPABASE_URL = env.VITE_SUPABASE_URL ?? "";
export const SUPABASE_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Two permanent test accounts (created on first run) and their shared password, from .env.local. */
export const E2E = {
  password: env.E2E_PASSWORD ?? "",
  a: { email: env.E2E_USER_A_EMAIL ?? "", username: "e2e_user_a" },
  b: { email: env.E2E_USER_B_EMAIL ?? "", username: "e2e_user_b" },
};
export const hasTestAccounts = !!(E2E.password && E2E.a.email && E2E.b.email);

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
  init: { method?: string; body?: unknown; prefer?: string; token?: string } = {},
): Promise<RestResult> {
  return page.evaluate(
    async ({ url, key, path, init }) => {
      const res = await fetch(`${url}/rest/v1/${path}`, {
        method: init.method ?? "GET",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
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

export interface TestUser {
  token: string;
  userId: string;
  profileId: string;
  email: string;
  username: string;
}

/**
 * Logs a test account in through the Auth API (in the page, like the app does), creating it the
 * first time. Returns its access token for calling the Data API as that user.
 */
export async function loginTestUser(
  page: Page,
  who: { email: string; username: string },
): Promise<TestUser> {
  const auth = await page.evaluate(
    async ({ url, key, email, password, username }) => {
      const post = (path: string, body: unknown) =>
        fetch(`${url}/auth/v1/${path}`, {
          method: "POST",
          headers: { apikey: key, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).then(async (r) => ({ status: r.status, body: await r.json() }));
      let res = await post("token?grant_type=password", { email, password });
      if (res.status === 400 && res.body.error_code === "invalid_credentials") {
        const signup = await post("signup", {
          email,
          password,
          data: { username, display_name: username },
        });
        if (signup.status >= 300)
          return { error: `signup ${signup.status} ${JSON.stringify(signup.body)}` };
        res = await post("token?grant_type=password", { email, password });
      }
      if (res.status !== 200) return { error: `login ${res.status} ${JSON.stringify(res.body)}` };
      return { token: res.body.access_token as string, userId: res.body.user.id as string };
    },
    {
      url: SUPABASE_URL,
      key: SUPABASE_KEY,
      email: who.email,
      password: E2E.password,
      username: who.username,
    },
  );
  if ("error" in auth) throw new Error(`Could not log in ${who.email}: ${auth.error}`);
  const prof = await rest(page, `profiles?user_id=eq.${auth.userId}&select=id,username`, {
    token: auth.token,
  });
  const row = (prof.body as { id: string; username: string }[])[0];
  if (!row) throw new Error(`${who.email} has no profile row: ${JSON.stringify(prof)}`);
  return { ...auth, profileId: row.id, email: who.email, username: row.username };
}
