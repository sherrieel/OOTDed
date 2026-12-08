import { expect, test } from "@playwright/test";

// Current prototype behaviour (browser-only storage). These guard the UX while Supabase is added.

test("discover feed links to an outfit and its tagged pieces", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "View @sofia.m's Vacation outfit" }).click();
  await expect(page).toHaveURL(/#\/outfit\/sofia$/);
  await expect(page.getByRole("heading", { name: "Shop This Look" })).toBeVisible();
  await page
    .getByRole("link", { name: /Reformation Tiered Cotton Sundress/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#\/product\/sofia-1$/);
  await expect(page.getByText("Tiered Cotton Sundress").first()).toBeVisible();
});

test("search finds items by brand and the availability filter applies", async ({ page }) => {
  await page.goto("/#/search");
  await page.getByRole("searchbox", { name: "Search OOTDed" }).fill("Reformation");
  await page.getByRole("tab", { name: /^Items/ }).click();
  await expect(
    page.getByRole("link", { name: "Reformation Tiered Cotton Sundress, available" }),
  ).toBeVisible();
  const chip = page.getByRole("button", { name: "Available now" });
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
});

test("saving a look shows it in Saved and survives a reload", async ({ page }) => {
  await page.goto("/#/outfit/sofia");
  // The photo's bookmark icon and the text button share a label; use the text button.
  await page.locator("button.btn", { hasText: "Save this look" }).click();
  await expect(page.getByRole("button", { name: "Saved to your looks" })).toBeVisible();
  await page.goto("/#/saved");
  await expect(page.getByRole("link", { name: "View @sofia.m's Vacation outfit" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "View @sofia.m's Vacation outfit" })).toBeVisible();
});

test("profile display name edits persist", async ({ page }) => {
  await page.goto("/#/profile/settings");
  const name = page.getByRole("textbox", { name: "Display name" });
  await name.fill("Test Closet");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Test Closet" })).toBeVisible();
});

test("sell flow starts from a bundled sample photo", async ({ page }) => {
  await page.goto("/#/sell");
  await expect(page.getByRole("heading", { name: "Or try a sample" })).toBeVisible();
  await page.locator(".samples .sample").first().click();
  await expect(page.getByText("Sample photo")).toBeVisible();
});

test("checkout is clearly labelled as a simulation", async ({ page }) => {
  await page.goto("/#/product/sofia-1");
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.goto("/#/checkout");
  await page.getByLabel("Full name").fill("Test Buyer");
  await page.getByLabel("Email").fill("buyer@example.com");
  await page.getByLabel("Street address").fill("1 Main St");
  await page.getByLabel("City").fill("Ann Arbor");
  await page.getByLabel("State").fill("MI");
  await page.getByLabel("ZIP code").fill("48109");
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText(/Payments are simulated/)).toBeVisible();
  await expect(page.getByText("Demo", { exact: true })).toBeVisible();
});

test("offline demo: always signed in as the local closet, login explains accounts", async ({
  page,
}) => {
  await page.goto("/#/profile");
  await expect(page.getByText("@your.closet")).toBeVisible();
  await page.goto("/#/login");
  await expect(page.getByText("Accounts need a Supabase connection")).toBeVisible();
});

test("profile form validates the ship-from address", async ({ page }) => {
  await page.goto("/#/profile/settings");
  await page.getByRole("textbox", { name: "State" }).fill("M");
  await page.getByRole("textbox", { name: "ZIP code" }).fill("481");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("alert")).toContainText("Check the highlighted fields.");
  await expect(page.getByText("Use the 2-letter state code, e.g. MI.")).toBeVisible();
  await expect(page.getByText("Enter a 5-digit ZIP code.")).toBeVisible();
});
