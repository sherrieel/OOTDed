import { devices, expect, test, type Page } from "@playwright/test";
import { E2E, hasTestAccounts } from "./helpers";

// The real screens, on a phone-sized viewport.
test.use({ ...devices["Pixel 7"] });

async function logIn(page: Page, email: string, password = E2E.password) {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}
async function logOut(page: Page) {
  await page.goto("/#/profile/settings");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
}

test.describe("guests", () => {
  test("can browse and search, but selling, saves and profile ask them to log in", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /^View @sofia\.m's/ })).toBeVisible();
    await page.goto("/#/search");
    await page.getByRole("searchbox", { name: "Search OOTDed" }).fill("Reformation");
    await expect(page.getByText(/for “Reformation”/)).toBeVisible();

    for (const [hash, title] of [
      ["#/sell", "Log in to sell"],
      ["#/saved", "Log in to see your saves"],
      ["#/profile", "Log in to your profile"],
    ]) {
      await page.goto(`/${hash}`);
      await expect(page.getByText(title, { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "Log in", exact: true })).toBeVisible();
      await expect(page).toHaveTitle("Log in · OOTDed");
    }

    // Tapping a bookmark goes to log-in instead of saving.
    await page.goto("/#/outfit/sofia");
    await page.locator("button.btn", { hasText: "Save this look" }).click();
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByText("Log in to save", { exact: true })).toBeVisible();
  });

  test("auth screens fit a phone: no sideways scroll, 16px inputs, large tap targets", async ({
    page,
  }) => {
    for (const hash of ["#/login", "#/signup"]) {
      await page.goto(`/${hash}`);
      await expect(page.locator(".auth-form")).toBeVisible();
      const m = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        fonts: [...document.querySelectorAll<HTMLInputElement>(".auth-form input")].map((i) =>
          parseFloat(getComputedStyle(i).fontSize),
        ),
        targets: [
          ...document.querySelectorAll<HTMLElement>(".auth-page button, .auth-form input"),
        ].map((el) => el.getBoundingClientRect().height),
      }));
      expect(m.overflow, hash).toBeLessThanOrEqual(0);
      expect(Math.min(...m.fonts), hash).toBeGreaterThanOrEqual(16);
      expect(Math.min(...m.targets), hash).toBeGreaterThanOrEqual(44);
    }
  });

  test("forms explain what's wrong", async ({ page }) => {
    await page.goto("/#/signup");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByText("Use 3–30 lowercase letters, numbers, dots or underscores."),
    ).toBeVisible();
    await expect(page.getByText("Enter a valid email address.")).toBeVisible();
    await expect(page.getByText("Enter your password.")).toBeVisible();

    await page.getByRole("textbox", { name: "Username" }).fill("new_shopper");
    await page.getByRole("textbox", { name: "Email" }).fill("new.shopper@example.com");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();

    // A username that already exists (a demo seller).
    await page.getByRole("textbox", { name: "Username" }).fill("sofia.m");
    await page.getByLabel("Password", { exact: true }).fill("long enough password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("alert")).toContainText("That username is taken. Try another.");
  });
});

test.describe("accounts", () => {
  test.skip(
    !hasTestAccounts,
    "Set E2E_USER_A_EMAIL, E2E_USER_B_EMAIL and E2E_PASSWORD in .env.local",
  );

  test("sign up, stay signed in across reloads, log out and log back in", async ({ page }) => {
    const stamp = Date.now().toString(36);
    const username = `e2e_${stamp}`;
    const email = `ootded.e2e.${stamp}@example.com`;

    await page.goto("/#/signup");
    await page.getByRole("textbox", { name: "Username" }).fill(username);
    await page.getByRole("textbox", { name: "Display name (optional)" }).fill("New Shopper");
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(E2E.password);
    await page.getByRole("button", { name: "Create account" }).click();

    // Lands on their own, empty profile.
    await expect(page).toHaveURL(/#\/profile$/);
    await expect(page.getByRole("heading", { level: 1, name: "New Shopper" })).toBeVisible();
    await expect(page.getByText(`@${username}`)).toBeVisible();
    await expect(page.getByRole("heading", { name: "No looks yet." })).toBeVisible();

    await page.reload();
    await expect(page.getByText(`@${username}`)).toBeVisible();

    await logOut(page);
    await expect(page.getByText(`@${username}`)).toHaveCount(0);
    await logIn(page, email);
    await expect(page.getByText(`@${username}`)).toBeVisible();

    // Signing up again with the same email is refused clearly.
    await logOut(page);
    await page.goto("/#/signup");
    await page.getByRole("textbox", { name: "Username" }).fill(`${username}_2`);
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(E2E.password);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "An account with this email already exists. Log in instead.",
    );
  });

  test("wrong password gives a clear message", async ({ page }) => {
    await page.goto("/#/login");
    await logIn(page, E2E.a.email, `${E2E.password}-wrong`);
    await expect(page.getByRole("alert")).toContainText("Email or password is incorrect.");
  });

  test("after logging in from a save button, you return to the look", async ({ page }) => {
    await page.goto("/#/outfit/sofia");
    await page.locator("button.btn", { hasText: "Save this look" }).click();
    await logIn(page, E2E.a.email);
    await expect(page).toHaveURL(/#\/outfit\/sofia$/);
    await expect(page.getByRole("heading", { name: "Shop This Look" })).toBeVisible();
  });

  test("profile edits are saved to the account and shown after logging in again", async ({
    page,
  }) => {
    await page.goto("/#/profile");
    await logIn(page, E2E.b.email);
    await page.getByRole("tab", { name: "Settings" }).click();
    const bio = `Thrifting since ${Date.now()}`;
    await page.getByRole("textbox", { name: "Display name" }).fill("Tester B");
    await page.getByRole("textbox", { name: "Bio" }).fill(bio);
    await page.getByRole("textbox", { name: "City" }).fill("Ann Arbor");
    await page.getByRole("textbox", { name: "State" }).fill("mi");
    await page.getByRole("textbox", { name: "ZIP code" }).fill("48109");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();

    await logOut(page);
    await logIn(page, E2E.b.email);
    await page.getByRole("tab", { name: "Settings" }).click();
    await expect(page.getByRole("textbox", { name: "Bio" })).toHaveValue(bio);
    await expect(page.getByRole("textbox", { name: "State" })).toHaveValue("MI");
    await expect(page.getByRole("textbox", { name: "ZIP code" })).toHaveValue("48109");
  });

  test("two accounts on one device don't see each other's saves", async ({ page }) => {
    // A saves a look.
    await page.goto("/#/saved");
    await logIn(page, E2E.a.email);
    await page.goto("/#/outfit/nia");
    const saveBtn = page.locator("button.btn", { hasText: /Save this look|Saved to your looks/ });
    if ((await saveBtn.textContent())?.includes("Save this look")) await saveBtn.click();
    await expect(page.locator("button.btn", { hasText: "Saved to your looks" })).toBeVisible();

    // B, on the same browser, starts with nothing saved.
    await logOut(page);
    await page.goto("/#/saved");
    await logIn(page, E2E.b.email);
    await expect(page.getByRole("heading", { name: "No saved looks yet." })).toBeVisible();

    // A's save is still there when A comes back.
    await logOut(page);
    await page.goto("/#/saved");
    await logIn(page, E2E.a.email);
    await expect(
      page.getByRole("link", { name: "View @nia.styles's Date Night outfit" }),
    ).toBeVisible();
  });
});
