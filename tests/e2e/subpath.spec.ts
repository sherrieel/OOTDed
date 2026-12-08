import { expect, test } from "@playwright/test";
import { expectImagesLoaded, watchPage } from "./helpers";

const BASE = "http://localhost:4311/ootded/";

test("app works when hosted under a sub-path (BASE_PATH=/ootded/)", async ({ page }) => {
  const { problems } = watchPage(page);
  for (const hash of ["", "#/search", "#/sell", "#/outfit/sofia"]) {
    await page.goto(BASE + hash);
    await expect(page.locator("main")).toBeVisible();
    await expectImagesLoaded(page);
  }
  const srcs = await page.$$eval("img", (imgs) =>
    imgs.map((i) => new URL((i as HTMLImageElement).src).pathname),
  );
  for (const p of srcs.filter((p) => p.includes("/assets/")))
    expect(p.startsWith("/ootded/")).toBe(true);
  expect(problems).toEqual([]);
});
