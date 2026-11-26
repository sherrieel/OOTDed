import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";

/**
 * Functional tests run against production builds served by `vite preview` on dedicated ports
 * (so they never clash with `pnpm dev` / `pnpm preview`):
 *
 *  - "bundled" (always): builds with the Supabase variables blanked, so the app uses its bundled
 *    demo data. Port 4310 at "/", port 4311 under the sub-path "/ootded/".
 *  - "supabase" (only when .env.local or the environment sets VITE_SUPABASE_URL and
 *    VITE_SUPABASE_PUBLISHABLE_KEY): builds against the real project on port 4312 and checks
 *    the catalog, the seed data and the row-level security policies.
 */
const env = loadEnv("production", process.cwd(), "VITE_");
export const supabaseEnv = {
  url: env.VITE_SUPABASE_URL ?? "",
  key: env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
};
const withSupabase = !!(supabaseEnv.url && supabaseEnv.key);
const BUNDLED = "VITE_SUPABASE_URL= VITE_SUPABASE_PUBLISHABLE_KEY=";

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { trace: "off" },
  projects: [
    {
      name: "bundled",
      testDir: "tests/e2e",
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:4310/" },
    },
    ...(withSupabase
      ? [
          {
            name: "supabase-setup",
            testDir: "tests/supabase",
            testMatch: /.*\.setup\.ts/,
            use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:4312/" },
          },
          {
            name: "supabase",
            testDir: "tests/supabase",
            testMatch: /.*\.spec\.ts/,
            dependencies: ["supabase-setup"],
            use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:4312/" },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: `${BUNDLED} pnpm exec vite build && pnpm exec vite preview --port 4310 --strictPort`,
      url: "http://localhost:4310/",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `${BUNDLED} BASE_PATH=/ootded/ pnpm exec vite build --outDir dist-subpath && pnpm exec vite preview --outDir dist-subpath --base /ootded/ --port 4311 --strictPort`,
      url: "http://localhost:4311/ootded/",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    ...(withSupabase
      ? [
          {
            command:
              "pnpm exec vite build --outDir dist-supabase && pnpm exec vite preview --outDir dist-supabase --port 4312 --strictPort",
            url: "http://localhost:4312/",
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
          },
        ]
      : []),
  ],
});
