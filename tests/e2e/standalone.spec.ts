import { expect, test } from "@playwright/test";
import { expectImagesLoaded, watchPage } from "./helpers";

const ROUTES: [string, string][] = [
  ["", "Discover · OOTDed"],
  ["#/outfit/sofia", "Shop the look · OOTDed"],
  ["#/product/sofia-1", "Product · OOTDed"],
  ["#/search", "Search · OOTDed"],
  ["#/sell", "Sell your look · OOTDed"],
  ["#/saved", "Saved · OOTDed"],
  ["#/messages", "Messages · OOTDed"],
  ["#/seller/amara.edit", "Seller · OOTDed"],
  ["#/profile", "Profile · OOTDed"],
  ["#/profile/settings", "Profile · OOTDed"],
];

test.describe("runs standalone, without Figma Make", () => {
  for (const [hash, title] of ROUTES) {
    test(`renders ${hash || "#/"} with no errors or external requests`, async ({ page }) => {
      const { problems, external } = watchPage(page);
      await page.goto(`/${hash}`);
      await expect(page).toHaveTitle(title);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
      await expectImagesLoaded(page);
      expect(problems).toEqual([]);
      expect(external, "requests to third-party hosts").toEqual([]);
    });
  }

  test("bundled photos are real images, not Git LFS pointer files", async ({ page, request }) => {
    await page.goto("/");
    await expectImagesLoaded(page);
    const srcs = await page.$$eval("img.outfit-image", (imgs) =>
      imgs.map((i) => (i as HTMLImageElement).src),
    );
    expect(srcs.length).toBeGreaterThan(5);
    for (const src of srcs) {
      const res = await request.get(src);
      expect(res.ok(), src).toBe(true);
      expect((await res.body()).length, `${src} looks like an LFS pointer`).toBeGreaterThan(10_000);
    }
  });

  test("brand fonts are self-hosted and load", async ({ page }) => {
    const fontUrls: string[] = [];
    page.on("response", (r) => r.url().endsWith(".woff2") && fontUrls.push(r.url()));
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    for (const family of [
      "DM Sans:Regular",
      "DM Sans:Medium",
      "DM Sans:SemiBold",
      "Bodoni Moda:Regular",
    ]) {
      const loaded = await page.evaluate(
        (f) =>
          [...document.fonts].some(
            (ff) => ff.family.replace(/"/g, "") === f && ff.status === "loaded",
          ),
        family,
      );
      expect(loaded, `${family} loaded`).toBe(true);
    }
    expect(fontUrls.length).toBeGreaterThan(0);
    for (const u of fontUrls) expect(new URL(u).hostname).toBe("localhost");
  });
});
