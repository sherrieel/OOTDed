import { test as setup } from "@playwright/test";
import { E2E, hasTestAccounts, loginTestUser } from "./helpers";

/** Runs before the supabase tests: makes sure test accounts A and B exist (creates them once). */
setup("test accounts A and B exist", async ({ page }) => {
  setup.skip(!hasTestAccounts, "No E2E_* settings in .env.local");
  await page.goto("/");
  await loginTestUser(page, E2E.a);
  await loginTestUser(page, E2E.b);
});
