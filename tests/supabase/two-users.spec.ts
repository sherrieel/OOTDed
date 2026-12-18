import { expect, test, type Page } from "@playwright/test";
import { E2E, hasTestAccounts, isDenied, loginTestUser, rest, type TestUser } from "./helpers";

/**
 * Two real accounts, A and B, talking to the Data API with their own access tokens. Each must be
 * able to read and change its own private data, and must be unable to read or change the
 * other's. Every write by B against A's data is followed by A checking nothing changed.
 */
test.skip(
  !hasTestAccounts,
  "Set E2E_USER_A_EMAIL, E2E_USER_B_EMAIL and E2E_PASSWORD in .env.local",
);
test.describe.configure({ mode: "serial" });

let page: Page;
let a: TestUser;
let b: TestUser;
const rows = (r: { body: unknown }) => r.body as Record<string, unknown>[];

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await page.goto("/");
  a = await loginTestUser(page, E2E.a);
  b = await loginTestUser(page, E2E.b);
  // Clear anything a previous, interrupted run left behind (each user can only delete their own).
  for (const u of [a, b]) {
    await rest(page, `outfits?seller_id=eq.${u.profileId}`, { method: "DELETE", token: u.token });
    await rest(page, `saved_items?user_id=eq.${u.userId}`, { method: "DELETE", token: u.token });
    await rest(page, `saved_outfits?user_id=eq.${u.userId}`, { method: "DELETE", token: u.token });
    await rest(page, `boards?user_id=eq.${u.userId}`, { method: "DELETE", token: u.token });
  }
});
test.afterAll(async () => {
  await page?.close();
});

test("each test account has its own profile, created by the sign-up trigger", async () => {
  expect(a.userId).not.toBe(b.userId);
  expect(a.profileId).not.toBe(b.profileId);
  expect(a.username).not.toBe(b.username);
});

test("profile: owner can edit; the other user cannot", async () => {
  const bio = `A's bio ${Date.now()}`;
  const own = await rest(page, `profiles?id=eq.${a.profileId}`, {
    method: "PATCH",
    token: a.token,
    body: { bio, display_name: "Tester A" },
    prefer: "return=representation",
  });
  expect(own.status).toBe(200);
  expect(rows(own)[0]).toMatchObject({ bio, display_name: "Tester A" });

  // B can read A's public profile...
  const seen = await rest(page, `profiles?id=eq.${a.profileId}&select=bio`, { token: b.token });
  expect(rows(seen)).toEqual([{ bio }]);
  // ...but B's update matches no rows (RLS), and nothing changes.
  const hijack = await rest(page, `profiles?id=eq.${a.profileId}`, {
    method: "PATCH",
    token: b.token,
    body: { bio: "hacked by B", display_name: "B was here" },
    prefer: "return=representation",
  });
  expect(hijack.status).toBe(200);
  expect(rows(hijack)).toEqual([]);
  const after = await rest(page, `profiles?id=eq.${a.profileId}&select=bio,display_name`, {
    token: a.token,
  });
  expect(rows(after)).toEqual([{ bio, display_name: "Tester A" }]);
});

test("profile: usernames and seller ratings can't be changed by anyone", async () => {
  const rename = await rest(page, `profiles?id=eq.${a.profileId}`, {
    method: "PATCH",
    token: a.token,
    body: { username: "someone_else" },
  });
  expect(isDenied(rename), JSON.stringify(rename)).toBe(true);
  const rating = await rest(page, `profiles?id=eq.${a.profileId}`, {
    method: "PATCH",
    token: a.token,
    body: { rating: 5, sales_count: 999 },
  });
  expect(isDenied(rating), JSON.stringify(rating)).toBe(true);
  const created = await rest(page, "profiles", {
    method: "POST",
    token: b.token,
    body: { user_id: b.userId, username: "second_profile" },
  });
  expect(isDenied(created), JSON.stringify(created)).toBe(true);
});

test("private ship-from details: only the owner can read or write them", async () => {
  const mine = {
    profile_id: a.profileId,
    ship_from_city: "Ann Arbor",
    ship_from_state: "MI",
    ship_from_zip: "48109",
  };
  const save = await rest(page, "profile_private", {
    method: "POST",
    token: a.token,
    body: mine,
    prefer: "resolution=merge-duplicates,return=representation",
  });
  // 201 on the first run, 200 when the row already exists (upsert).
  expect([200, 201], JSON.stringify(save)).toContain(save.status);

  const bReads = await rest(page, `profile_private?profile_id=eq.${a.profileId}`, {
    token: b.token,
  });
  expect(rows(bReads)).toEqual([]);
  const bWrites = await rest(page, `profile_private?profile_id=eq.${a.profileId}`, {
    method: "PATCH",
    token: b.token,
    body: { ship_from_zip: "00000" },
    prefer: "return=representation",
  });
  expect(rows(bWrites)).toEqual([]);
  const bUpserts = await rest(page, "profile_private", {
    method: "POST",
    token: b.token,
    body: { ...mine, ship_from_zip: "00000" },
    prefer: "resolution=merge-duplicates",
  });
  expect(isDenied(bUpserts), JSON.stringify(bUpserts)).toBe(true);

  const aReads = await rest(
    page,
    `profile_private?profile_id=eq.${a.profileId}&select=ship_from_zip`,
    {
      token: a.token,
    },
  );
  expect(rows(aReads)).toEqual([{ ship_from_zip: "48109" }]);
  // B only ever sees their own private row.
  const bOwn = await rest(page, "profile_private?select=profile_id", { token: b.token });
  expect(rows(bOwn)).toEqual([{ profile_id: b.profileId }]);
});

test("saved items: each user sees and changes only their own", async () => {
  const save = await rest(page, "saved_items", {
    method: "POST",
    token: a.token,
    body: { item_id: "sofia-1" },
  });
  expect(save.status, JSON.stringify(save)).toBe(201);

  expect(rows(await rest(page, "saved_items?select=item_id", { token: a.token }))).toEqual([
    { item_id: "sofia-1" },
  ]);
  expect(rows(await rest(page, "saved_items?select=item_id", { token: b.token }))).toEqual([]);

  const forged = await rest(page, "saved_items", {
    method: "POST",
    token: b.token,
    body: { user_id: a.userId, item_id: "nia-1" },
  });
  expect(isDenied(forged), JSON.stringify(forged)).toBe(true);
  const bDeletes = await rest(page, `saved_items?user_id=eq.${a.userId}`, {
    method: "DELETE",
    token: b.token,
    prefer: "return=representation",
  });
  expect(rows(bDeletes)).toEqual([]);
  expect(rows(await rest(page, "saved_items?select=item_id", { token: a.token }))).toHaveLength(1);

  const aDeletes = await rest(page, "saved_items?item_id=eq.sofia-1", {
    method: "DELETE",
    token: a.token,
    prefer: "return=representation",
  });
  expect(rows(aDeletes)).toHaveLength(1);
});

test("moodboards: private to their owner", async () => {
  const made = await rest(page, "boards", {
    method: "POST",
    token: a.token,
    body: { name: "A's Vacation" },
    prefer: "return=representation",
  });
  expect(made.status, JSON.stringify(made)).toBe(201);
  const board = rows(made)[0].id as string;
  const pin = await rest(page, "board_items", {
    method: "POST",
    token: a.token,
    body: { board_id: board, item_id: "sofia-1" },
  });
  expect(pin.status, JSON.stringify(pin)).toBe(201);

  expect(rows(await rest(page, `boards?id=eq.${board}`, { token: b.token }))).toEqual([]);
  expect(rows(await rest(page, `board_items?board_id=eq.${board}`, { token: b.token }))).toEqual(
    [],
  );
  const rename = await rest(page, `boards?id=eq.${board}`, {
    method: "PATCH",
    token: b.token,
    body: { name: "Mine now" },
    prefer: "return=representation",
  });
  expect(rows(rename)).toEqual([]);
  const sneak = await rest(page, "board_items", {
    method: "POST",
    token: b.token,
    body: { board_id: board, item_id: "nia-1" },
  });
  expect(isDenied(sneak), JSON.stringify(sneak)).toBe(true);
  const del = await rest(page, `boards?id=eq.${board}`, {
    method: "DELETE",
    token: b.token,
    prefer: "return=representation",
  });
  expect(rows(del)).toEqual([]);

  const still = await rest(page, `boards?id=eq.${board}&select=name,board_items(item_id)`, {
    token: a.token,
  });
  expect(rows(still)).toEqual([{ name: "A's Vacation", board_items: [{ item_id: "sofia-1" }] }]);
  const cleanup = await rest(page, `boards?id=eq.${board}`, {
    method: "DELETE",
    token: a.token,
    prefer: "return=representation",
  });
  expect(rows(cleanup)).toHaveLength(1);
});

test("listings: a seller manages their own; others can't touch them", async () => {
  // A lists a look with one hidden piece (hidden keeps it out of the public feed during tests).
  const look = await rest(page, "outfits", {
    method: "POST",
    token: a.token,
    body: {
      seller_id: a.profileId,
      image_path: "f1531.png",
      occasion: "Everyday",
      caption: "A's look",
    },
    prefer: "return=representation",
  });
  expect(look.status, JSON.stringify(look)).toBe(201);
  const outfitId = rows(look)[0].id as string;
  const piece = await rest(page, "items", {
    method: "POST",
    token: a.token,
    body: {
      outfit_id: outfitId,
      name: "Test Dress",
      brand: "Test",
      size: "S",
      condition: "Excellent",
      price: 40,
      category: "Dresses",
      status: "hidden",
    },
    prefer: "return=representation",
  });
  expect(piece.status, JSON.stringify(piece)).toBe(201);
  const itemId = rows(piece)[0].id as string;

  // Nobody can list under someone else's name.
  const impersonate = await rest(page, "outfits", {
    method: "POST",
    token: b.token,
    body: { seller_id: a.profileId, image_path: "f1531.png", occasion: "Everyday" },
  });
  expect(isDenied(impersonate), JSON.stringify(impersonate)).toBe(true);
  const addPiece = await rest(page, "items", {
    method: "POST",
    token: b.token,
    body: {
      outfit_id: outfitId,
      name: "Extra",
      brand: "B",
      size: "M",
      condition: "Good",
      price: 1,
      category: "Tops",
    },
  });
  expect(isDenied(addPiece), JSON.stringify(addPiece)).toBe(true);

  // B can't change or delete A's look or piece, or the demo sellers' pieces.
  for (const [path, body] of [
    [`outfits?id=eq.${outfitId}`, { caption: "B edited" }],
    [`items?id=eq.${itemId}`, { price: 1 }],
    ["items?id=eq.sofia-1", { status: "sold" }],
  ] as const) {
    const r = await rest(page, path, {
      method: "PATCH",
      token: b.token,
      body,
      prefer: "return=representation",
    });
    expect(rows(r), path).toEqual([]);
  }
  const bDelete = await rest(page, `outfits?id=eq.${outfitId}`, {
    method: "DELETE",
    token: b.token,
    prefer: "return=representation",
  });
  expect(rows(bDelete)).toEqual([]);
  // Hidden pieces are invisible to everyone but their seller.
  expect(rows(await rest(page, `items?id=eq.${itemId}`, { token: b.token }))).toEqual([]);
  expect(rows(await rest(page, `items?id=eq.${itemId}`))).toEqual([]);

  // A can update their own piece and look.
  const aEdit = await rest(page, `items?id=eq.${itemId}`, {
    method: "PATCH",
    token: a.token,
    body: { price: 35 },
    prefer: "return=representation",
  });
  expect(rows(aEdit)[0]).toMatchObject({ price: 35, status: "hidden" });
  const unchanged = await rest(page, `outfits?id=eq.${outfitId}&select=caption`, {
    token: a.token,
  });
  expect(rows(unchanged)).toEqual([{ caption: "A's look" }]);
  expect(rows(await rest(page, "items?id=eq.sofia-1&select=status"))).toEqual([
    { status: "available" },
  ]);

  const aDelete = await rest(page, `outfits?id=eq.${outfitId}`, {
    method: "DELETE",
    token: a.token,
    prefer: "return=representation",
  });
  expect(rows(aDelete)).toHaveLength(1);
});

test("messages: private to the two people in a conversation; blocking stops replies", async () => {
  const rpc = (fn: string, token: string, body: Record<string, unknown> = {}) =>
    rest(page, `rpc/${fn}`, { method: "POST", token, body });
  const started = await rpc("start_conversation", a.token, { p_recipient: b.profileId });
  expect(started.status, JSON.stringify(started)).toBe(200);
  const id = started.body as string;
  // Starting again finds the same conversation.
  expect((await rpc("start_conversation", a.token, { p_recipient: b.profileId })).body).toBe(id);

  const text = `Hi from A ${Date.now()}`;
  const sent = await rpc("send_message", a.token, { p_conversation: id, p_body: text });
  expect(sent.status, JSON.stringify(sent)).toBe(200);

  // B sees it in their inbox, unread, and can read the thread.
  const inbox = rows(await rpc("my_conversations", b.token));
  const convo = inbox.find((c) => c.id === id);
  expect(convo).toMatchObject({ other_id: a.profileId, last_body: text, last_mine: false });
  expect(convo!.unread as number).toBeGreaterThanOrEqual(1);
  const thread = rows(
    await rest(page, `messages?conversation_id=eq.${id}&select=body,sender_id`, {
      token: b.token,
    }),
  );
  expect(thread.at(-1)).toEqual({ body: text, sender_id: a.profileId });
  await rpc("mark_conversation_read", b.token, { p_conversation: id });
  const read = rows(await rpc("my_conversations", b.token)).find((c) => c.id === id);
  expect(read!.unread).toBe(0);

  // Nobody can write to the tables directly or pretend to be the other person.
  const forged = await rest(page, "messages", {
    method: "POST",
    token: b.token,
    body: { conversation_id: id, sender_id: a.profileId, body: "forged" },
  });
  expect(isDenied(forged), JSON.stringify(forged)).toBe(true);

  // Once B blocks A, A can't send; unblocking restores it.
  const ok = (r: { status: number }) => [200, 204].includes(r.status);
  expect(ok(await rpc("block_user", b.token, { p_profile: a.profileId }))).toBe(true);
  const refused = await rpc("send_message", a.token, {
    p_conversation: id,
    p_body: "still there?",
  });
  expect(refused.status, JSON.stringify(refused)).toBe(400);
  expect(rows(await rpc("my_conversations", a.token)).find((c) => c.id === id)).toMatchObject({
    blocked_me: true,
  });
  expect(ok(await rpc("unblock_user", b.token, { p_profile: a.profileId }))).toBe(true);

  // Reports are write-only: B can file one but not read reports back.
  const report = await rpc("report_user", b.token, {
    p_profile: a.profileId,
    p_conversation: id,
    p_reason: "other",
    p_details: "Automated test report",
  });
  expect(ok(report), JSON.stringify(report)).toBe(true);
  expect(isDenied(await rest(page, "reports?select=*", { token: b.token }))).toBe(true);
});
