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

test("navigation: five bottom tabs, Saved is the bookmark in the header", async ({ page }) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 1366, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary navigation" });
    await expect(nav.getByRole("link")).toHaveText([
      "Discover",
      "Search",
      "Sell",
      "Messages",
      "Profile",
    ]);
    // Exactly one Saved destination: the header bookmark. No bag or cart anywhere.
    await expect(page.getByRole("link", { name: "Saved" })).toHaveCount(1);
    await expect(page.locator('a[href*="bag"], a[href*="cart"], .bag-button')).toHaveCount(0);

    // Saved content is still there behind the bookmark.
    await page.goto("/#/outfit/sofia");
    await page.locator("button.btn", { hasText: /Save this look|Saved to your looks/ }).click();
    await page.goto("/#/search");
    await page.getByRole("link", { name: "Saved" }).click();
    await expect(page).toHaveURL(/#\/saved$/);
    await expect(page.getByRole("link", { name: "Saved" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1, name: "Saved" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /^Moodboards/ })).toBeVisible();
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(0);
    await page.evaluate(() => localStorage.clear());
  }
  // Old Profile tabs now point at the real destinations.
  await page.goto("/#/profile/saved");
  await expect(page.getByRole("heading", { level: 1, name: "Saved" })).toBeVisible();
  await page.goto("/#/profile/messages");
  await expect(page.getByRole("heading", { level: 1, name: "Messages" })).toBeVisible();
  await page.goto("/#/profile");
  await expect(page.getByRole("tab")).toHaveText([
    "My Looks",
    "Active",
    "Pending",
    "Sold",
    "Settings",
  ]);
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

test("no cart or checkout: product pages offer Message Seller and Save", async ({ page }) => {
  await page.goto("/#/product/sofia-1");
  await expect(page.getByRole("button", { name: "Message Seller" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeVisible();
  for (const gone of ["Add to bag", "Buy now", "Checkout"])
    await expect(page.getByRole("button", { name: gone })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /shopping bag/i })).toHaveCount(0);
  await expect(page.getByText(/does not process payments/)).toBeVisible();
  // Old cart routes fall back to Discover.
  await page.goto("/#/checkout");
  await expect(page).toHaveTitle("Discover · OOTDed");
});

test("message a seller about a piece: preview, safety notice, quick message, reply", async ({
  page,
}) => {
  await page.goto("/#/product/amara-1");
  await page.getByRole("button", { name: "Message Seller" }).click();
  await expect(page).toHaveURL(/#\/messages\/c/);
  // The listing preview and the safety notice open the conversation.
  await expect(page.locator(".chat-item")).toContainText("$");
  await expect(page.locator(".chat-item")).toContainText("Available");
  await expect(
    page.getByText(
      "OOTDed connects buyers and sellers but does not process payments or provide transaction protection. Please use caution when arranging payments or meeting in person.",
    ),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hi! Is this still available?" }).click();
  await expect(page.getByRole("textbox", { name: /Message @amara.edit/ })).toHaveValue(
    "Hi! Is this still available?",
  );
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".is-mine .bubble")).toHaveText("Hi! Is this still available?");
  // Demo sellers answer automatically.
  await expect(page.locator(".is-theirs .bubble")).toHaveText("Yes, it’s still available!");

  // The conversation is in the inbox and survives a reload.
  await page.goto("/#/messages");
  await page.reload();
  const row = page.locator(".inbox-row").first();
  await expect(row).toContainText("amara.edit");
  await expect(row).toContainText("Yes, it’s still available!");
});

test("block and report a user from a conversation", async ({ page }) => {
  await page.goto("/#/seller/priya.s");
  await page.getByRole("button", { name: "Message", exact: true }).click();
  await page.getByRole("button", { name: "Conversation options" }).click();
  await page.getByRole("button", { name: "Report user" }).click();
  await page.getByLabel("Spam").check();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText(/your report about @priya.s was sent/)).toBeVisible();
  // Reporting also blocked them (the default): the composer is replaced.
  await expect(page.getByText("You blocked @priya.s.")).toBeVisible();
  await page.getByRole("button", { name: "Unblock" }).click();
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
});

test("location: set a city, browse Nearby closest first, distances on listings", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Set location" }).click();
  await page.getByRole("textbox", { name: "City or ZIP code" }).fill("48104");
  await page.getByRole("button", { name: "Set", exact: true }).click();
  await expect(page.locator(".location-sheet .location-current")).toContainText("Ann Arbor, MI");
  await page.getByRole("button", { name: "10 mi" }).click();
  await page.getByRole("button", { name: "Show listings" }).click();

  await expect(page.locator(".location-bar")).toContainText("Ann Arbor, MI · Within 10 mi");
  await expect(page.getByRole("button", { name: "Nearby" })).toHaveClass(/is-active/);
  // Ann Arbor and Ypsilanti are within 10 miles; Detroit and New York are not.
  const sellers = page.locator(".outfit-meta strong");
  await expect(sellers).toHaveText(["@amara.edit", "@ella.rewear"]);
  await expect(page.locator(".outfit-place").first()).toContainText("Under 5 mi");

  // The location is remembered, and product pages show the approximate distance.
  await page.reload();
  await expect(page.locator(".location-bar")).toContainText("Ann Arbor, MI");
  await page.goto("/#/product/chloe-1");
  await expect(page.locator(".listing-facts")).toContainText("Detroit, MI · 35 mi away");

  // Search combines the distance filter with other filters and sorts by distance.
  await page.goto("/#/search");
  await page.getByRole("searchbox", { name: "Search OOTDed" }).fill("a");
  await page.getByRole("tab", { name: /^Items/ }).click();
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("button", { name: "Within 50 mi" }).click();
  await page.getByRole("button", { name: /^Show \d+ pieces/ }).click();
  await expect(page.getByRole("button", { name: "Remove filter Within 50 mi" })).toBeVisible();
  await page.getByRole("combobox", { name: "Sort" }).selectOption("distance");
  const places = await page.locator(".item-card .item-place").allTextContents();
  expect(places.length).toBeGreaterThan(0);
  expect(places.every((p) => /Ann Arbor|Ypsilanti|Detroit|Royal Oak/.test(p))).toBe(true);
  expect(places[0]).toContain("Ann Arbor");
});

test("offline demo: always signed in as the local closet, login explains accounts", async ({
  page,
}) => {
  await page.goto("/#/profile");
  await expect(page.getByText("@your.closet")).toBeVisible();
  await page.goto("/#/login");
  await expect(page.getByText("Accounts need a Supabase connection")).toBeVisible();
});

test("profile form validates the city, state and ZIP", async ({ page }) => {
  await page.goto("/#/profile/settings");
  await page.getByRole("textbox", { name: "State" }).fill("M");
  await page.getByRole("textbox", { name: "ZIP code" }).fill("481");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("alert")).toContainText("Check the highlighted fields.");
  await expect(page.getByText("Use the 2-letter state code, e.g. MI.")).toBeVisible();
  await expect(page.getByText("Enter a 5-digit ZIP code.")).toBeVisible();
});
