import { effectiveStatus, outfits as catalog, type Outfit } from "./data";
import { itemMeta, styleMap } from "./search";

/**
 * Personalized "For You" ranking, deliberately simple. A taste profile is built from the looks the
 * person liked or saved, the pieces they saved, and the styles they picked in Settings; each look
 * then scores points for matching styles, occasion, categories and brands. Sold-out looks go last,
 * and looks already liked or saved rank a little lower so new finds come first.
 */
export interface Signals {
  liked: Set<string>;
  savedOutfits: Set<string>;
  savedItems: Set<string>;
  stylePrefs: string[];
  purchased: Set<string>;
}

const stylesOf = (o: Outfit) => (o.styles?.length ? o.styles : (styleMap[o.id] ?? []));

export function hasSignals(s: Signals) {
  return s.liked.size + s.savedOutfits.size + s.savedItems.size + s.stylePrefs.length > 0;
}

export function recommend(list: Outfit[], s: Signals): Outfit[] {
  if (!hasSignals(s)) return list;

  const taste = {
    style: new Map<string, number>(),
    occasion: new Map<string, number>(),
    category: new Map<string, number>(),
    brand: new Map<string, number>(),
  };
  const add = (m: Map<string, number>, key: string, w: number) => m.set(key, (m.get(key) ?? 0) + w);

  for (const o of catalog) {
    const w = (s.liked.has(o.id) ? 2 : 0) + (s.savedOutfits.has(o.id) ? 3 : 0);
    if (w) {
      stylesOf(o).forEach((st) => add(taste.style, st, w));
      add(taste.occasion, o.occasion, w);
    }
    for (const i of o.items) {
      if (!s.savedItems.has(i.id)) continue;
      const m = itemMeta(i);
      add(taste.category, m.category, 2);
      add(taste.brand, i.brand, 2);
      stylesOf(o).forEach((st) => add(taste.style, st, 1));
      add(taste.occasion, o.occasion, 1);
    }
  }
  for (const st of s.stylePrefs) add(taste.style, st, 4);

  const score = (o: Outfit) => {
    let n = 0;
    for (const st of stylesOf(o)) n += taste.style.get(st) ?? 0;
    n += 1.5 * (taste.occasion.get(o.occasion) ?? 0);
    for (const i of o.items) {
      n += 0.5 * (taste.category.get(itemMeta(i).category) ?? 0);
      n += taste.brand.get(i.brand) ?? 0;
    }
    if (s.liked.has(o.id) || s.savedOutfits.has(o.id)) n -= 2;
    if (o.items.every((i) => effectiveStatus(i, s.purchased) === "sold")) n -= 1000;
    return n;
  };

  // Stable: equal scores keep the feed's newest-first order.
  return list
    .map((o, index) => ({ o, index, n: score(o) }))
    .sort((a, b) => b.n - a.n || a.index - b.index)
    .map((x) => x.o);
}
