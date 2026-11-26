import type { Outfit } from "../data";
import { supabase } from "../lib/supabase";
import { CATALOG_QUERY, toOutfit, type OutfitRow } from "./catalogMapping";

/**
 * Loads every public look with its seller and pieces, newest first, in the same shape as the
 * bundled demo data so the screens don't need to know where the data came from.
 */
export async function fetchCatalog(): Promise<Outfit[]> {
  if (!supabase) throw new Error("Supabase is not configured");
  const { data, error } = await supabase
    .from("outfits")
    .select(CATALOG_QUERY)
    .order("created_at", { ascending: false })
    .overrideTypes<OutfitRow[], { merge: false }>();
  if (error) throw new Error(`Could not load the catalog: ${error.message}`);
  return data.map((row) => toOutfit(row)).filter((o) => o.items.length > 0);
}
