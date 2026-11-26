import { expect, test } from "@playwright/test";
import { isDenied, rest } from "./helpers";

// Row-level security and privileges, checked as an anonymous visitor using the publishable key.
// Every write below must be refused; the final checks prove nothing changed.

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("anyone can read the public catalog", async ({ page }) => {
  const looks = await rest(page, "outfits?select=id,items!inner(id)");
  const pieces = await rest(page, "items?select=id,status");
  const sellers = await rest(page, "profiles?select=username,rating,sales_count");
  expect(looks.status).toBe(200);
  expect((looks.body as unknown[]).length).toBe(12);
  expect((pieces.body as unknown[]).length).toBe(34);
  expect((sellers.body as unknown[]).length).toBeGreaterThanOrEqual(12);
});

test("anonymous visitors cannot create, change or delete listings", async ({ page }) => {
  const insertLook = await rest(page, "outfits", {
    method: "POST",
    body: {
      seller_id: "00000000-0000-4000-8000-000000000001",
      image_path: "f1531.png",
      occasion: "Everyday",
    },
  });
  expect(isDenied(insertLook), JSON.stringify(insertLook)).toBe(true);

  const markSold = await rest(page, "items?id=eq.sofia-1", {
    method: "PATCH",
    body: { status: "sold", price: 1 },
    prefer: "return=representation",
  });
  expect(isDenied(markSold), JSON.stringify(markSold)).toBe(true);

  const del = await rest(page, "items?id=eq.sofia-1", { method: "DELETE" });
  expect(isDenied(del), JSON.stringify(del)).toBe(true);

  const editProfile = await rest(page, "profiles?username=eq.sofia.m", {
    method: "PATCH",
    body: { rating: 1 },
  });
  expect(isDenied(editProfile), JSON.stringify(editProfile)).toBe(true);

  const after = await rest(page, "items?id=eq.sofia-1&select=status,price");
  expect(after.body).toEqual([{ status: "available", price: 64 }]);
  const seller = await rest(page, "profiles?username=eq.sofia.m&select=rating");
  expect(seller.body).toEqual([{ rating: 4.9 }]);
});

test("private tables are not readable or writable anonymously", async ({ page }) => {
  for (const table of [
    "profile_private",
    "saved_outfits",
    "saved_items",
    "boards",
    "board_outfits",
    "board_items",
  ]) {
    const read = await rest(page, `${table}?select=*`);
    expect(isDenied(read), `${table}: ${JSON.stringify(read)}`).toBe(true);
  }
  const save = await rest(page, "saved_items", { method: "POST", body: { item_id: "sofia-1" } });
  expect(isDenied(save), JSON.stringify(save)).toBe(true);
});
