import type { Status } from "../data";
import type { BoardElement } from "../board";
import { supabase } from "../lib/supabase";

/**
 * Saved looks, saved pieces and moodboards for the signed-in user, plus sellers' availability
 * updates. Row-level security (initial migration) limits every call to the user's own rows.
 * Each function throws an Error with a message for the person when something goes wrong.
 */

export interface SavedBoard {
  id: string;
  name: string;
  background: string;
  elements: BoardElement[];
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
      .select(
        "id, name, background, board_elements(id, kind, outfit_id, item_id, image_url, x, y, w, rotation, z)",
      )
      .order("created_at"),
  ]);
  check(o.error ?? i.error ?? b.error, "load your saves");
  return {
    outfits: o.data!.map((r) => r.outfit_id as string),
    items: i.data!.map((r) => r.item_id as string),
    boards: b.data!.map((r) => ({
      id: r.id as string,
      name: r.name as string,
      background: r.background as string,
      elements: (r.board_elements as ElementRow[]).map(fromRow),
    })),
  };
}

interface ElementRow {
  id: string;
  kind: BoardElement["kind"];
  outfit_id: string | null;
  item_id: string | null;
  image_url: string | null;
  x: number;
  y: number;
  w: number;
  rotation: number;
  z: number;
}
const fromRow = (r: ElementRow): BoardElement => ({
  id: r.id,
  kind: r.kind,
  ref: r.outfit_id ?? r.item_id ?? undefined,
  image: r.image_url ?? undefined,
  x: r.x,
  y: r.y,
  w: r.w,
  rotation: r.rotation,
  z: r.z,
});
const round = (n: number) => Math.round(n * 100) / 100;
const toRow = (boardId: string, e: BoardElement) => ({
  id: e.id,
  board_id: boardId,
  kind: e.kind,
  outfit_id: e.kind === "outfit" ? e.ref : null,
  item_id: e.kind === "item" ? e.ref : null,
  image_url: e.kind === "image" ? e.image : null,
  x: round(Math.min(150, Math.max(-50, e.x))),
  y: round(Math.min(150, Math.max(-50, e.y))),
  w: round(Math.min(150, Math.max(5, e.w))),
  rotation: round(((e.rotation + 540) % 360) - 180),
  z: e.z,
});

/**
 * Saves a moodboard canvas: new or changed elements are upserted, removed ones deleted, and the
 * background colour updated when given.
 */
export async function saveBoard(
  boardId: string,
  changed: BoardElement[],
  removed: string[],
  background?: string,
) {
  if (changed.length) {
    const { error } = await db()
      .from("board_elements")
      .upsert(changed.map((e) => toRow(boardId, e)));
    check(error, "save the moodboard");
  }
  if (removed.length) {
    const { error } = await db().from("board_elements").delete().in("id", removed);
    check(error, "save the moodboard");
  }
  if (background) {
    const { error } = await db().from("boards").update({ background }).eq("id", boardId);
    check(error, "save the background");
  }
}

/** Saves or unsaves a look or piece. Moodboards keep their own copy on the canvas. */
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

/** A seller changes one of their pieces to Available, Reserved or Sold. */
export async function updateItemStatus(itemId: string, status: Status) {
  const { data, error } = await db().from("items").update({ status }).eq("id", itemId).select("id");
  check(error, "update the status");
  if (!data?.length) throw new Error("Couldn’t update the status: only the seller can change it.");
}
