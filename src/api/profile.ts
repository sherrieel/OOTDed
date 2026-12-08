import { supabase } from "../lib/supabase";
import { photoPath, removePhotos, uploadPhoto } from "./photos";

export interface ShipFrom {
  city: string;
  state: string;
  zip: string;
}

/** The signed-in person: their public profile plus private details. */
export interface Account {
  /** auth.users id, or "local" in the offline demo. */
  userId: string;
  email: string;
  /** public.profiles id. */
  profileId: string;
  username: string;
  displayName: string;
  bio: string;
  /** Public URL of the profile photo in Storage (Supabase mode only). */
  avatarUrl?: string;
  shipFrom: ShipFrom;
  /** Styles the person likes (For You recommendations); private to them. */
  stylePrefs: string[];
}

export type ProfileEdits = Pick<Account, "displayName" | "bio" | "shipFrom">;

export const BIO_MAX = 160;
export const DISPLAY_NAME_MAX = 30;

/** Field-level problems with a profile edit, keyed by field. Empty when valid. */
export function validateProfile(p: ProfileEdits) {
  const e: Partial<Record<"displayName" | "bio" | "city" | "state" | "zip", string>> = {};
  if (!p.displayName.trim()) e.displayName = "Enter a display name.";
  else if (p.displayName.trim().length > DISPLAY_NAME_MAX)
    e.displayName = `Use ${DISPLAY_NAME_MAX} characters or fewer.`;
  if (p.bio.length > BIO_MAX) e.bio = `Use ${BIO_MAX} characters or fewer.`;
  if (p.shipFrom.state && !/^[A-Z]{2}$/.test(p.shipFrom.state))
    e.state = "Use the 2-letter state code, e.g. MI.";
  if (p.shipFrom.zip && !/^\d{5}$/.test(p.shipFrom.zip)) e.zip = "Enter a 5-digit ZIP code.";
  const anyAddress = p.shipFrom.city || p.shipFrom.state || p.shipFrom.zip;
  if (anyAddress && !p.shipFrom.city.trim()) e.city = "Enter a city, or clear the address.";
  if (anyAddress && !p.shipFrom.state) e.state ??= "Enter a state, or clear the address.";
  return e;
}

/** Public "City, ST" shown on listings; the ZIP stays private. */
export const publicLocation = (s: ShipFrom) =>
  s.city.trim() && s.state ? `${s.city.trim()}, ${s.state}` : "";

const NETWORK = "Can’t reach OOTDed right now. Check your connection and try again.";

/** Loads the profile rows for a signed-in user. Returns null if they have no profile yet. */
export async function fetchAccount(userId: string, email: string): Promise<Account | null> {
  if (!supabase) throw new Error("Supabase is not configured");
  const { data: p, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message || NETWORK);
  if (!p) return null;
  const { data: priv, error: privError } = await supabase
    .from("profile_private")
    // "*" so log-in still works before the style_prefs column has been added.
    .select("*")
    .eq("profile_id", p.id)
    .maybeSingle();
  if (privError) throw new Error(privError.message || NETWORK);
  return {
    userId,
    email,
    profileId: p.id,
    username: p.username,
    displayName: p.display_name,
    bio: p.bio,
    avatarUrl: p.avatar_url ?? undefined,
    stylePrefs: (priv?.style_prefs as string[] | undefined) ?? [],
    shipFrom: {
      city: priv?.ship_from_city ?? "",
      state: priv?.ship_from_state ?? "",
      zip: priv?.ship_from_zip ?? "",
    },
  };
}

/** Saves profile edits. Returns an error message, or null on success. */
export async function saveAccount(account: Account, edits: ProfileEdits): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const shipFrom = { ...edits.shipFrom, city: edits.shipFrom.city.trim() };
  const { data, error } = await supabase
    .from("profiles")
    .update({
      display_name: edits.displayName.trim(),
      bio: edits.bio.trim(),
      location: publicLocation(shipFrom),
    })
    .eq("id", account.profileId)
    .select("id");
  if (error) return friendlyDbError(error.message);
  if (!data?.length) return "Your session has expired. Log in again to save your profile.";

  const { error: privError } = await supabase.from("profile_private").upsert({
    profile_id: account.profileId,
    ship_from_city: shipFrom.city,
    ship_from_state: shipFrom.state,
    ship_from_zip: shipFrom.zip,
  });
  if (privError) return friendlyDbError(privError.message);
  return null;
}

function friendlyDbError(message: string) {
  if (/fetch|network/i.test(message)) return NETWORK;
  if (/JWT|expired/i.test(message)) return "Your session has expired. Log in again.";
  if (/check constraint/i.test(message)) return "Some details aren’t in the expected format.";
  return `Couldn’t save your profile: ${message}`;
}

/**
 * Uploads a new profile photo (a data URL) to the user's folder, or removes it (null), and
 * records it on the profile. Returns the new URL, or throws with a message for the person.
 */
export async function saveAvatar(
  account: Account,
  photo: string | null,
): Promise<string | undefined> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const uploaded: string[] = [];
  try {
    const url = photo ? await uploadPhoto(photo, account.userId, uploaded) : null;
    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: url })
      .eq("id", account.profileId);
    if (error) throw new Error(error.message);
    const old = photoPath(account.avatarUrl);
    if (old) await removePhotos([old]);
    return url ?? undefined;
  } catch (e) {
    await removePhotos(uploaded);
    const msg = (e as Error).message;
    throw new Error(
      /fetch|network/i.test(msg)
        ? NETWORK
        : /bucket not found/i.test(msg)
          ? "Photo storage isn’t set up yet (run the photo_storage SQL migration)."
          : `Couldn’t save your photo: ${msg}`,
    );
  }
}

/** Saves the person's style preferences. Returns an error message, or null. */
export async function saveStylePrefs(account: Account, prefs: string[]): Promise<string | null> {
  if (!supabase) return "Supabase is not configured.";
  const { data, error } = await supabase
    .from("profile_private")
    .update({ style_prefs: prefs })
    .eq("profile_id", account.profileId)
    .select("profile_id");
  if (error)
    return /style_prefs|schema cache/i.test(error.message)
      ? "Style preferences aren’t set up yet (run the requests SQL migration)."
      : friendlyDbError(error.message);
  if (!data?.length) return "Your session has expired. Log in again.";
  return null;
}
