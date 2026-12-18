import type { Outfit } from "../data";
import type { Place } from "../location";
import { supabase } from "../lib/supabase";
import { photoPath, removePhotos, uploadPhoto } from "./photos";
import { buildOutfit, type Draft } from "../sell";
import { CATALOG_QUERY, toOutfit, type OutfitRow } from "./catalogMapping";
import { publicLocation, type Account } from "./profile";

function friendly(message: string) {
  if (/fetch|network/i.test(message))
    return "Can’t reach OOTDed right now. Check your connection and try again.";
  if (/bucket not found/i.test(message))
    return "Photo storage isn’t set up yet (run the photo_storage SQL migration).";
  if (/row-level security|JWT|expired/i.test(message))
    return "Your session has expired. Log in again, then publish.";
  if (/area_label|negotiable|pickup|schema cache/i.test(message))
    return "Listing locations aren’t set up yet (run the local_marketplace SQL migration).";
  if (/check constraint|too long/i.test(message))
    return "Some details are too long or in the wrong format. Shorten them and try again.";
  return message;
}

/**
 * Publishes a draft: uploads its photos to Storage, then creates the look and its pieces in the
 * database. If any step fails, everything created so far is removed again. Returns the new look
 * as the app shows it.
 */
export async function publishListing(d: Draft, account: Account): Promise<Outfit> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const look = buildOutfit(d, "draft", {
    username: account.username,
    location: publicLocation(account.shipFrom),
  });
  const uploaded: string[] = [];
  const urls = new Map<string, Promise<string>>();
  // The same photo can appear twice (a product photo is also the look's cover); upload it once.
  const upload = (src: string) => {
    if (!urls.has(src)) urls.set(src, uploadPhoto(src, account.userId, uploaded));
    return urls.get(src)!;
  };
  let outfitId: string | null = null;

  try {
    const image = await upload(look.image);
    const itemPhotos = await Promise.all(
      look.items.map((i) => Promise.all((i.photos ?? []).map(upload))),
    );

    const { data: outfit, error: outfitError } = await supabase
      .from("outfits")
      .insert({
        seller_id: account.profileId,
        image_path: image,
        caption: look.caption.slice(0, 500),
        occasion: look.occasion,
        tags: look.tags,
        styles: look.styles ?? [],
        is_tall: look.tall,
        area_label: look.area?.label ?? "",
        area_lat: look.area ? Math.round(look.area.lat * 100) / 100 : null,
        area_lng: look.area ? Math.round(look.area.lng * 100) / 100 : null,
        pickup: look.pickup ?? true,
        shipping: look.shipping ?? true,
      })
      .select("id")
      .single();
    if (outfitError) throw new Error(outfitError.message);
    outfitId = outfit.id as string;

    const { data: items, error: itemsError } = await supabase
      .from("items")
      .insert(
        look.items.map((i, position) => ({
          outfit_id: outfitId,
          position,
          name: i.name.slice(0, 80),
          brand: i.brand.slice(0, 60),
          size: i.size.slice(0, 30),
          condition: i.condition,
          price: i.price,
          retail: i.retail > 0 ? i.retail : null,
          status: "available",
          times_worn: Math.max(0, Math.round(i.worn)),
          measurements: i.measure,
          flaws: i.flaws,
          description: i.desc.slice(0, 1000),
          category: i.category ?? "Accessories",
          color: i.color ?? "Neutral",
          tag_x: Math.min(100, Math.max(0, i.tag[0])),
          tag_y: Math.min(100, Math.max(0, i.tag[1])),
          zoom: i.zoom,
          untagged: !!i.untagged,
          negotiable: !!i.negotiable,
        })),
      )
      .select("id, position");
    if (itemsError) throw new Error(itemsError.message);

    const photoRows = items.flatMap((row) =>
      itemPhotos[row.position as number].map((path, position) => ({
        item_id: row.id,
        path,
        position,
      })),
    );
    if (photoRows.length) {
      const { error } = await supabase.from("item_photos").insert(photoRows);
      if (error) throw new Error(error.message);
    }

    const { data: saved, error: readError } = await supabase
      .from("outfits")
      .select(CATALOG_QUERY)
      .eq("id", outfitId)
      .single()
      .overrideTypes<OutfitRow, { merge: false }>();
    if (readError) throw new Error(readError.message);
    return { ...toOutfit(saved), mine: true };
  } catch (e) {
    // Best-effort clean-up so a failed publish leaves nothing half-finished behind.
    if (outfitId) await supabase.from("outfits").delete().eq("id", outfitId);
    await removePhotos(uploaded);
    throw new Error(friendly((e as Error).message));
  }
}

/* ------------------------------ editing and removing listings ------------------------------ */

export interface ListingEdits {
  name: string;
  brand: string;
  size: string;
  condition: string;
  price: number;
  retail: number;
  desc: string;
  measure: string;
  flaws: string;
  negotiable: boolean;
  /** Look-level: the approximate area and how the buyer can get the pieces. */
  area: Place;
  pickup: boolean;
  shipping: boolean;
  /** The piece's photos in order: existing URLs to keep, plus new photos as data URLs. */
  photos: string[];
}

/**
 * Saves a seller's edits to one piece: its details, and its photo list (new photos are uploaded,
 * removed ones are deleted from Storage). Returns the saved photo URLs, in order.
 */
export async function updateListing(
  outfitId: string,
  itemId: string,
  before: string[],
  edits: ListingEdits,
  account: Account,
  /** The look's cover photo: never deleted from Storage here, even if removed from the piece. */
  cover: string,
): Promise<string[]> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const uploaded: string[] = [];
  try {
    const photos = await Promise.all(
      edits.photos.map((p) => uploadPhoto(p, account.userId, uploaded)),
    );
    const { data, error } = await supabase
      .from("items")
      .update({
        name: edits.name.trim().slice(0, 80),
        brand: edits.brand.trim().slice(0, 60),
        size: edits.size.trim().slice(0, 30),
        condition: edits.condition,
        price: edits.price,
        retail: edits.retail > 0 ? edits.retail : null,
        description: edits.desc.trim().slice(0, 1000),
        measurements: edits.measure.trim(),
        flaws: edits.flaws.trim(),
        negotiable: edits.negotiable,
      })
      .eq("id", itemId)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data.length) throw new Error("Only the seller can edit this listing.");
    const { error: lookError } = await supabase
      .from("outfits")
      .update({
        area_label: edits.area.label,
        area_lat: Math.round(edits.area.lat * 100) / 100,
        area_lng: Math.round(edits.area.lng * 100) / 100,
        pickup: edits.pickup,
        shipping: edits.shipping,
      })
      .eq("id", outfitId);
    if (lookError) throw new Error(lookError.message);

    const { error: delError } = await supabase.from("item_photos").delete().eq("item_id", itemId);
    if (delError) throw new Error(delError.message);
    if (photos.length) {
      const { error: insError } = await supabase
        .from("item_photos")
        .insert(photos.map((path, position) => ({ item_id: itemId, path, position })));
      if (insError) throw new Error(insError.message);
    }
    const gone = before
      .filter((p) => !photos.includes(p) && p !== cover)
      .map(photoPath)
      .filter((p) => p !== null);
    await removePhotos(gone);
    return photos;
  } catch (e) {
    await removePhotos(uploaded);
    throw new Error(friendly((e as Error).message));
  }
}

/**
 * Removes one piece. If it is the last piece of its look, the whole look goes too. Its photos
 * are deleted from Storage (best effort).
 */
export async function deleteListing(outfit: Outfit, itemId: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const item = outfit.items.find((i) => i.id === itemId);
  const lastPiece = outfit.items.length <= 1;
  const { data, error } = lastPiece
    ? await supabase.from("outfits").delete().eq("id", outfit.id).select("id")
    : await supabase.from("items").delete().eq("id", itemId).select("id");
  if (error) throw new Error(friendly(error.message));
  if (!data.length) throw new Error("Only the seller can remove this listing.");
  // A look's cover can be its first piece's photo; keep it while the look stays.
  const files = [
    ...(item?.photos ?? []).filter((p) => lastPiece || p !== outfit.image),
    ...(lastPiece ? [outfit.image] : []),
  ]
    .map(photoPath)
    .filter((p) => p !== null);
  await removePhotos([...new Set(files)]);
  return { lookRemoved: lastPiece };
}
