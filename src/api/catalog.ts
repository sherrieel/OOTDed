import type { Outfit } from "../data";
import { supabase } from "../lib/supabase";
import { CATALOG_QUERY, LEGACY_CATALOG_QUERY, toOutfit, type OutfitRow } from "./catalogMapping";

/**
 * Loads every public look with its seller and pieces, newest first, in the same shape as the
 * bundled demo data so the screens don't need to know where the data came from.
 */
export async function fetchCatalog(): Promise<Outfit[]> {
  if (!supabase) throw new Error("Supabase is not configured");
  const load = (query: string) =>
    supabase!
      .from("outfits")
      .select(query)
      .order("created_at", { ascending: false })
      .overrideTypes<OutfitRow[], { merge: false }>();
  let { data, error } = await load(CATALOG_QUERY);
  // Before the local_marketplace migration the location columns don't exist yet: keep the
  // marketplace working (without distances) until it has been run.
  if (error?.code === "42703") {
    console.warn("Run the local_marketplace SQL migration to enable listing locations.");
    ({ data, error } = await load(LEGACY_CATALOG_QUERY));
  }
  if (error || !data) throw new Error(`Could not load the catalog: ${error?.message}`);
  return data.map((row) => toOutfit(row)).filter((o) => o.items.length > 0);
}
