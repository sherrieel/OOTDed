import { supabase } from "../lib/supabase";

/** Supabase Storage bucket for outfit, piece and profile photos (see the photo_storage migration). */
export const PHOTO_BUCKET = "photos";

const assetPrefix = `${import.meta.env.BASE_URL}assets/`;

/**
 * Uploads one photo to the user's own folder and returns its public URL. Bundled sample photos
 * are stored by file name instead, and photos that are already URLs are kept as they are.
 */
export async function uploadPhoto(
  src: string,
  userId: string,
  uploaded: string[],
): Promise<string> {
  if (src.startsWith(assetPrefix)) return src.slice(assetPrefix.length);
  if (/^https?:/.test(src)) return src;
  const blob = await (await fetch(src)).blob();
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const bucket = supabase!.storage.from(PHOTO_BUCKET);
  const { error } = await bucket.upload(path, blob, {
    contentType: blob.type || "image/jpeg",
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Couldn’t upload a photo: ${error.message}`);
  uploaded.push(path);
  return bucket.getPublicUrl(path).data.publicUrl;
}

/** Deletes uploaded files (best effort). */
export async function removePhotos(paths: string[]) {
  if (paths.length) await supabase?.storage.from(PHOTO_BUCKET).remove(paths);
}

/** The storage path of one of our public photo URLs, or null for anything else. */
export function photoPath(url: string | null | undefined) {
  const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
  const at = url?.indexOf(marker) ?? -1;
  return at >= 0 ? decodeURIComponent(url!.slice(at + marker.length)) : null;
}
