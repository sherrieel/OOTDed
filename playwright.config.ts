import { defineConfig, devices } from "@playwright/test";

/**
 * Functional tests run against production builds served by `vite preview` on dedicated
 * ports (so they never clash with `pnpm dev` / `pnpm preview`):
 *  - the normal build at http://localhost:4310/
 *  - a second build with BASE_PATH=/ootded/ to prove the app works under a sub-path.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:4310/",
    trace: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm exec vite build && pnpm exec vite preview --port 4310 --strictPort",
      url: "http://localhost:4310/",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command:
        "BASE_PATH=/ootded/ pnpm exec vite build --outDir dist-subpath && pnpm exec vite preview --outDir dist-subpath --base /ootded/ --port 4311 --strictPort",
      url: "http://localhost:4311/ootded/",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
