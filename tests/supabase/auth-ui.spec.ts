import { devices, expect, test, type Page } from "@playwright/test";
import { E2E, hasTestAccounts, passwordSession, SUPABASE_URL } from "./helpers";

// The real screens, on a phone-sized viewport.
test.use({ ...devices["Pixel 7"] });

async function logIn(page: Page, email: string, password = E2E.password, expectSuccess = true) {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  // Wait until the log-in form is gone (the session is in place) before the next step.
  if (expectSuccess)
    await expect(page.getByRole("textbox", { name: "Email" })).toBeHidden({ timeout: 15_000 });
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

/* ------------------------------------------------------------------------------------------
 * Email confirmation is ON for this project. Supabase would email every new sign-up, so these
 * tests intercept the email-sending Auth endpoints in the browser (sign-up, resend) and never
 * create real accounts or send mail. The username check, log-in and data calls are real.
 * ---------------------------------------------------------------------------------------- */

type Json = Record<string, unknown>;
const json = (status: number, body: unknown) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});
const authPath = (path: string, grant?: string) => (url: URL) =>
  url.href.startsWith(`${SUPABASE_URL}/auth/v1/${path}`) &&
  (!grant || url.searchParams.get("grant_type") === grant);

/** What Supabase returns from /signup when the address must be confirmed (no session). */
function unconfirmedUser(email: string, username: string, existing = false) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  return {
    id,
    aud: "authenticated",
    role: "",
    email,
    phone: "",
    confirmation_sent_at: now,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { username },
    // An already-registered address comes back as a placeholder with no identities.
    identities: existing
      ? []
      : [
          {
            identity_id: crypto.randomUUID(),
            id,
            user_id: id,
            provider: "email",
            identity_data: { email, sub: id },
            email,
            created_at: now,
            updated_at: now,
          },
        ],
    created_at: now,
    updated_at: now,
    is_anonymous: false,
  };
}

/** Stubs the sign-up endpoint and records what the app sent. */
async function stubSignup(page: Page, reply: (body: Json) => ReturnType<typeof json>) {
  const calls: { url: URL; body: Json }[] = [];
  await page.route(authPath("signup"), (route) => {
    const body = route.request().postDataJSON() as Json;
    calls.push({ url: new URL(route.request().url()), body });
    return route.fulfill(reply(body));
  });
  return calls;
}

async function fillSignup(page: Page, username: string, email: string) {
  await page.goto("/#/signup");
  await page.getByRole("textbox", { name: "Username" }).fill(username);
  await page.getByRole("textbox", { name: "Display name (optional)" }).fill("New Shopper");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("a long test password");
  await page.getByRole("button", { name: "Create account" }).click();
}

test.describe("sign-up with email confirmation (no real emails)", () => {
  test("asks you to confirm your email, and can resend the link", async ({ page }) => {
    const username = `new_${Date.now().toString(36)}`;
    const email = `${username}@example.com`;
    const signups = await stubSignup(page, (b) =>
      json(200, unconfirmedUser(b.email as string, username)),
    );
    const resends: Json[] = [];
    await page.route(authPath("resend"), (route) => {
      resends.push(route.request().postDataJSON() as Json);
      return route.fulfill(json(200, {}));
    });

    await fillSignup(page, username, email);
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();

    // The app asked Supabase for the right account details and to send people back here.
    expect(signups).toHaveLength(1);
    expect(signups[0].body).toMatchObject({
      email,
      data: { username, display_name: "New Shopper" },
    });
    expect(signups[0].url.searchParams.get("redirect_to")).toMatch(/^http:\/\/localhost:4312\//);

    await page.getByRole("button", { name: "Resend email" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Email sent" })).toContainText(
      `We sent a new confirmation link to ${email}.`,
    );
    expect(resends).toEqual([expect.objectContaining({ type: "signup", email })]);

    await page.getByRole("button", { name: "Back to log in" }).click();
    await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(email);
  });

  test("Supabase sign-up problems are explained", async ({ page }) => {
    let reply = json(200, {});
    await stubSignup(page, () => reply);
    const cases: [ReturnType<typeof json>, string][] = [
      [
        json(200, unconfirmedUser("taken@example.com", "x", true)),
        "An account with this email already exists. Log in instead.",
      ],
      [
        json(400, {
          code: 400,
          error_code: "email_address_not_authorized",
          msg: "Email address not authorized",
        }),
        "We can’t send a confirmation email to this address yet.",
      ],
      [
        json(429, {
          code: 429,
          error_code: "over_email_send_rate_limit",
          msg: "email rate limit exceeded",
        }),
        "We’ve sent too many emails recently.",
      ],
    ];
    for (const [response, message] of cases) {
      reply = response;
      await fillSignup(page, `case_${Date.now().toString(36)}`, "taken@example.com");
      await expect(page.getByRole("alert")).toContainText(message);
    }
  });

  test("opening the confirmation link on the same device logs you in", async ({ page }) => {
    test.skip(!hasTestAccounts, "Needs the E2E test accounts in .env.local");
    await page.goto("/");
    // Stand-in for the session Supabase issues when the link is opened: test account B's.
    const session = await passwordSession(page, E2E.b.email);
    const username = `link_${Date.now().toString(36)}`;
    const signups = await stubSignup(page, (b) =>
      json(200, unconfirmedUser(b.email as string, username)),
    );
    const exchanges: Json[] = [];
    await page.route(authPath("token", "pkce"), (route) => {
      exchanges.push(route.request().postDataJSON() as Json);
      return route.fulfill(json(200, session));
    });

    await fillSignup(page, username, `${username}@example.com`);
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

    // The email link sends the browser to redirect_to with ?code=...
    const back = new URL(signups[0].url.searchParams.get("redirect_to")!);
    back.searchParams.set("code", "confirm-code-123");
    await page.goto(back.toString());

    await expect(page).toHaveURL(/\/#\/profile$/);
    expect(page.url()).not.toContain("code=");
    expect(exchanges).toEqual([
      expect.objectContaining({ auth_code: "confirm-code-123", code_verifier: expect.any(String) }),
    ]);
    const bUser = await page.getByText(/^@/).first().textContent();
    expect(bUser).toMatch(/^@[a-z0-9._]+$/);
    await expect(page.getByRole("tab", { name: "Settings" })).toBeVisible();
  });

  test("a link opened in another browser asks you to log in", async ({ page }) => {
    await page.goto("/?code=from-another-device");
    await expect(page).toHaveURL(/\/#\/login$/);
    await expect(page.getByRole("status").filter({ hasText: "Log in to continue" })).toContainText(
      "your email is now confirmed",
    );
  });

  test("an expired link says so", async ({ page }) => {
    await page.goto(
      "/?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
    );
    await expect(page).toHaveURL(/\/#\/login$/);
    await expect(page.getByRole("alert")).toContainText("That link has expired");
  });

  test("logging in before confirming explains why and offers a new link", async ({ page }) => {
    await page.route(authPath("token", "password"), (route) =>
      route.fulfill(
        json(400, { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" }),
      ),
    );
    await page.route(authPath("resend"), (route) =>
      route.fulfill(
        json(429, {
          code: 429,
          error_code: "over_email_send_rate_limit",
          msg: "email rate limit exceeded",
        }),
      ),
    );
    await page.goto("/#/login");
    await logIn(page, "waiting@example.com", "a long test password", false);
    await expect(page.getByRole("alert").first()).toContainText(
      "Confirm your email address first, using the link we sent you.",
    );
    await page.getByRole("button", { name: "Resend confirmation email" }).click();
    await expect(page.getByText("We’ve sent too many emails recently.")).toBeVisible();
  });
});

test.describe("existing accounts", () => {
  test.skip(
    !hasTestAccounts,
    "Set E2E_USER_A_EMAIL, E2E_USER_B_EMAIL and E2E_PASSWORD in .env.local",
  );

  test("log in, stay logged in across reloads, log out and log back in", async ({ page }) => {
    await page.goto("/#/profile");
    await logIn(page, E2E.a.email);
    const handle = page.locator(".profile-head .item-meta");
    await expect(handle).toHaveText(/^@[a-z0-9._]+$/);
    const username = await handle.textContent();

    await page.reload();
    await expect(handle).toHaveText(username!);

    await logOut(page);
    await expect(handle).toHaveCount(0);
    await logIn(page, E2E.a.email);
    await expect(handle).toHaveText(username!);
  });

  test("wrong password gives a clear message", async ({ page }) => {
    await page.goto("/#/login");
    await logIn(page, E2E.a.email, `${E2E.password}-wrong`, false);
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
    await expect(page.getByText(/your profile are stored in the OOTDed database/)).toBeVisible();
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
    await expect(page.getByRole("heading", { level: 1, name: "Tester B" })).toBeVisible();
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
