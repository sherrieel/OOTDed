import { expect, test } from "@playwright/test";
import { CATALOG_QUERY, toOutfit, type OutfitRow } from "../../src/api/catalogMapping";
import { outfits as bundled } from "../../src/data";
import { itemMeta, styleMap } from "../../src/search";
import { rest, SUPABASE_URL } from "./helpers";

const demo = bundled.filter((o) => !o.mine);

test("the database catalog matches the bundled demo data, field for field", async ({ page }) => {
  await page.goto("/");
  const res = await rest(
    page,
    `outfits?select=${encodeURIComponent(CATALOG_QUERY.replace(/\s+/g, ""))}&order=created_at.desc`,
  );
  expect(res.status).toBe(200);
  // Looks with no visible pieces (e.g. a test account's hidden listing) never reach the feed.
  const fromDb = (res.body as OutfitRow[]).map((r) => toOutfit(r)).filter((o) => o.items.length);

  // Same looks, in the same feed order.
  expect(fromDb.map((o) => o.id)).toEqual(demo.map((o) => o.id));

  for (const [n, want] of demo.entries()) {
    const got = fromDb[n];
    const { items: wantItems, ...wantLook } = want;
    const { items: gotItems, ...gotLook } = got;
    // Bundled looks keep their styles in search.ts's styleMap; the database stores them per look.
    expect(gotLook).toEqual({
      ...wantLook,
      styles: styleMap[want.id],
      sellerId: gotLook.sellerId,
      demoSeller: true,
    });
    expect(gotItems.map((i) => i.id)).toEqual(wantItems.map((i) => i.id));
    for (const [k, wi] of wantItems.entries()) {
      const { category, color, days, untagged, photos, ...gi } = gotItems[k];
      expect(gi, wi.id).toEqual(wi);
      const meta = itemMeta(wi);
      // "days since listed" grows as time passes after seeding, so it is checked as a minimum.
      expect({ category, color }, wi.id).toEqual({ category: meta.category, color: meta.color });
      expect(days, wi.id).toBeGreaterThanOrEqual(meta.days);
      expect(untagged).toBeUndefined();
      expect(photos).toBeUndefined();
    }
  }
});

test("Discover loads its looks from Supabase", async ({ page }) => {
  const catalogCall = page.waitForResponse(
    (r) => r.url().startsWith(`${SUPABASE_URL}/rest/v1/outfits`) && r.request().method() === "GET",
  );
  await page.goto("/");
  expect((await catalogCall).status()).toBe(200);
  // For You appears once it is ranked.
  await expect(page.getByRole("link", { name: /^View @.+ outfit$/ }).first()).toBeVisible();

  const labels = await page
    .getByRole("link", { name: /^View @.+ outfit$/ })
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  expect(labels.sort()).toEqual(demo.map((o) => `View ${o.seller}'s ${o.occasion} outfit`).sort());
});

test("outfit, product and search screens work on database data", async ({ page }) => {
  await page.goto("/#/outfit/sofia");
  await expect(page.getByRole("heading", { name: "Shop This Look" })).toBeVisible();
  await page
    .getByRole("link", { name: /Reformation Tiered Cotton Sundress/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#\/product\/sofia-1$/);
  await expect(page.getByText("Tiered Cotton Sundress").first()).toBeVisible();

  await page.goto("/#/search");
  await page.getByRole("searchbox", { name: "Search OOTDed" }).fill("Reformation");
  await page.getByRole("tab", { name: /^Items/ }).click();
  await expect(
    page.getByRole("link", { name: "Reformation Tiered Cotton Sundress, available" }),
  ).toBeVisible();
});

test("shows a retry screen when the database can't be reached", async ({ page }) => {
  await page.route(`${SUPABASE_URL}/**`, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Loading looks…");
  // supabase-js retries failed reads 3 times (1s, 2s, 4s backoff) before giving up.
  await expect(page.getByRole("alert")).toContainText("We couldn’t load the marketplace.", {
    timeout: 15_000,
  });

  await page.unroute(`${SUPABASE_URL}/**`);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: /^View @sofia\.m's/ })).toBeVisible();
});
