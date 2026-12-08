import { expect, type Page } from "@playwright/test";

/** Collects console errors, failed requests and any request that leaves the local server. */
export function watchPage(page: Page) {
  const problems: string[] = [];
  const external: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("requestfailed", (r) => problems.push(`failed: ${r.url()}`));
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname) && !url.protocol.startsWith("data"))
      external.push(r.url());
  });
  return { problems, external };
}

/** Every <img> on the page has finished loading and decoded to a real image. */
export async function expectImagesLoaded(page: Page) {
  await page.waitForLoadState("networkidle");
  // Under load some images are still arriving after "networkidle": wait for them to settle.
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, {
    timeout: 10_000,
  });
  const broken = await page.$$eval("img", (imgs) =>
    imgs
      .filter((i) => !i.complete || i.naturalWidth === 0)
      .map((i) => i.getAttribute("src") ?? "(no src)"),
  );
  expect(broken, "images that failed to load").toEqual([]);
}
