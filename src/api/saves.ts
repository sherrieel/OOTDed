import type { Status } from "../data";
import { supabase } from "../lib/supabase";

/**
 * Saved looks, saved pieces and moodboards for the signed-in user, plus sellers' availability
 * updates. Row-level security (initial migration) limits every call to the user's own rows.
 * Each function throws an Error with a message for the person when something goes wrong.
 */

export interface SavedBoard {
  id: string;
  name: string;
  outfits: string[];
  items: string[];
}
export interface Saves {
  outfits: string[];
  items: string[];
  boards: SavedBoard[];
}

const db = () => {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
};

function check(error: { message: string } | null, action: string) {
  if (!error) return;
  const m = error.message;
  if (/fetch|network/i.test(m))
    throw new Error(`Couldn’t ${action}: can’t reach OOTDed. Check your connection.`);
  if (/JWT|expired/i.test(m))
    throw new Error(`Couldn’t ${action}: your session expired. Log in again.`);
  throw new Error(`Couldn’t ${action}: ${m}`);
}

export async function fetchSaves(): Promise<Saves> {
  const [o, i, b] = await Promise.all([
    db().from("saved_outfits").select("outfit_id").order("created_at"),
    db().from("saved_items").select("item_id").order("created_at"),
    db()
      .from("boards")
      .select("id, name, board_outfits(outfit_id), board_items(item_id)")
      .order("created_at"),
  ]);
  check(o.error ?? i.error ?? b.error, "load your saves");
  return {
    outfits: o.data!.map((r) => r.outfit_id as string),
    items: i.data!.map((r) => r.item_id as string),
    boards: b.data!.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      outfits: (r.board_outfits as { outfit_id: string }[]).map((x) => x.outfit_id),
      items: (r.board_items as { item_id: string }[]).map((x) => x.item_id),
    })),
  };
}

/** Saves or unsaves a look or piece. Unsaving also takes it off every moodboard. */
export async function setSaved(kind: "outfit" | "item", id: string, saved: boolean) {
  const table = kind === "outfit" ? "saved_outfits" : "saved_items";
  const col = kind === "outfit" ? "outfit_id" : "item_id";
  if (saved) {
    const row: Record<string, string> = kind === "outfit" ? { outfit_id: id } : { item_id: id };
    const { error } = await db().from(table).upsert(row, { ignoreDuplicates: true });
    check(error, "save that");
  } else {
    const { error } = await db().from(table).delete().eq(col, id);
    check(error, "remove that");
    const members = kind === "outfit" ? "board_outfits" : "board_items";
    const { error: boardError } = await db().from(members).delete().eq(col, id);
    check(boardError, "update your moodboards");
  }
}

export async function createBoards(boards: { id: string; name: string }[]) {
  const { error } = await db().from("boards").insert(boards);
  check(error, "create the moodboard");
}

export async function deleteBoard(id: string) {
  const { error } = await db().from("boards").delete().eq("id", id);
  check(error, "delete the moodboard");
}

export async function setBoardMember(
  boardId: string,
  kind: "outfit" | "item",
  id: string,
  member: boolean,
) {
  const table = kind === "outfit" ? "board_outfits" : "board_items";
  const col = kind === "outfit" ? "outfit_id" : "item_id";
  const row: Record<string, string> =
    kind === "outfit" ? { board_id: boardId, outfit_id: id } : { board_id: boardId, item_id: id };
  const { error } = member
    ? await db().from(table).upsert(row, { ignoreDuplicates: true })
    : await db().from(table).delete().eq("board_id", boardId).eq(col, id);
  check(error, "update the moodboard");
}

/** A seller changes one of their pieces to Available, Reserved or Sold. */
export async function updateItemStatus(itemId: string, status: Status) {
  const { data, error } = await db().from("items").update({ status }).eq("id", itemId).select("id");
  check(error, "update the status");
  if (!data?.length) throw new Error("Couldn’t update the status: only the seller can change it.");
}
