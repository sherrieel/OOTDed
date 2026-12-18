import { outfits, type Item, type Outfit, type Status } from "./data";
import { distanceTo, type LocationPref } from "./location";

export type Sort = "relevance" | "distance" | "newest" | "price-asc" | "price-desc";
export type Mode = "looks" | "items";

export interface Filters {
  occasion: string[];
  category: string[];
  style: string[];
  size: string[];
  brand: string[];
  color: string[];
  condition: string[];
  availability: string[];
  price: string | null;
  /** Miles from the browsing location (null = any distance). */
  distance: number | null;
}
export type ArrayKey = Exclude<keyof Filters, "price" | "distance">;

export interface SearchState {
  query: string;
  mode: Mode;
  sort: Sort;
  filters: Filters;
  /** Show results even with no query or filters ("browse everything"). */
  showAll: boolean;
}

export const newFilters = (): Filters => ({
  occasion: [],
  category: [],
  style: [],
  size: [],
  brand: [],
  color: [],
  condition: [],
  availability: [],
  price: null,
  distance: null,
});
export const newSearch = (): SearchState => ({
  query: "",
  mode: "looks",
  sort: "relevance",
  filters: newFilters(),
  showAll: false,
});
export const filterCount = (f: Filters) =>
  (Object.keys(f) as (keyof Filters)[]).reduce(
    (n, k) =>
      n +
      (k === "price" || k === "distance"
        ? f[k] !== null && f[k] !== undefined
          ? 1
          : 0
        : f[k].length),
    0,
  );

export const occasionList = [
  "Vacation",
  "Graduation",
  "Birthday",
  "Date Night",
  "Wedding Guest",
  "Everyday",
];
export const categories = [
  "Dresses",
  "Tops",
  "Bottoms",
  "Outerwear",
  "Bags",
  "Shoes",
  "Accessories",
];
export const styles = ["Minimal", "Romantic", "Classic", "Coastal", "Boho", "Effortless"];
export const conditions = ["Like new", "Excellent", "Very good", "Good"];
export const sizes = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "US 4–6",
  "Waist 28",
  "Shoes 7.5–8",
  "One size",
  "Other",
];
export const availabilityOptions: { value: Status; label: string }[] = [
  { value: "available", label: "Available" },
  { value: "pending", label: "Pending" },
  { value: "sold", label: "Sold" },
];
export const colorSwatch: Record<string, string> = {
  Black: "#222222",
  White: "#ffffff",
  Neutral: "#d8c3a5",
  Brown: "#6b4a36",
  Red: "#b3262e",
  Pink: "#e5a9b4",
  Green: "#9db39b",
  Yellow: "#e6c35c",
  Blue: "#4f6b8f",
  Burgundy: "#702c3a",
};
export const colors = Object.keys(colorSwatch);
export const priceBands = [
  { id: "u25", label: "Under $25", min: 0, max: 25 },
  { id: "25-50", label: "$25 – $50", min: 25, max: 50 },
  { id: "50-100", label: "$50 – $100", min: 50, max: 100 },
  { id: "100", label: "$100 and over", min: 100, max: Infinity },
];
export const sortLabels: Record<Sort, string> = {
  relevance: "Relevance",
  distance: "Nearest first",
  newest: "Newest listings",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
};

// [category, color, days since listed]
const meta: Record<string, [string, string, number]> = {
  "sofia-1": ["Dresses", "Yellow", 2],
  "sofia-2": ["Bags", "Neutral", 5],
  "sofia-3": ["Shoes", "Brown", 9],
  "nia-1": ["Dresses", "Black", 1],
  "nia-2": ["Bags", "Burgundy", 12],
  "emily-1": ["Dresses", "White", 4],
  "emily-2": ["Accessories", "Blue", 6],
  "emily-3": ["Bags", "Brown", 8],
  "isabel-1": ["Tops", "White", 10],
  "isabel-2": ["Outerwear", "Neutral", 7],
  "isabel-3": ["Bottoms", "Blue", 11],
  "isabel-4": ["Bags", "Neutral", 20],
  "aisha-1": ["Dresses", "Green", 2],
  "aisha-2": ["Shoes", "Neutral", 6],
  "chloe-1": ["Dresses", "Burgundy", 3],
  "chloe-2": ["Bags", "Black", 14],
  "chloe-3": ["Shoes", "Black", 16],
  "mei-1": ["Tops", "White", 5],
  "mei-2": ["Bags", "Neutral", 18],
  "mei-3": ["Shoes", "Brown", 13],
  "amara-1": ["Outerwear", "Brown", 1],
  "amara-2": ["Tops", "White", 15],
  "amara-3": ["Bottoms", "Neutral", 4],
  "amara-4": ["Bags", "Neutral", 9],
  "lucia-1": ["Bottoms", "Red", 6],
  "lucia-2": ["Bags", "Black", 21],
  "zara-1": ["Dresses", "Pink", 7],
  "zara-2": ["Bags", "Neutral", 10],
  "zara-3": ["Shoes", "Neutral", 25],
  "ella-1": ["Tops", "Blue", 2],
  "ella-2": ["Bottoms", "Blue", 8],
  "priya-1": ["Dresses", "Pink", 5],
  "priya-2": ["Bags", "White", 19],
  "priya-3": ["Shoes", "Neutral", 22],
};
export const styleMap: Record<string, string[]> = {
  sofia: ["Coastal", "Boho"],
  nia: ["Minimal", "Classic"],
  emily: ["Romantic", "Classic"],
  isabel: ["Effortless", "Minimal"],
  aisha: ["Romantic", "Minimal"],
  chloe: ["Romantic", "Classic"],
  mei: ["Coastal", "Boho"],
  amara: ["Effortless", "Classic"],
  lucia: ["Classic", "Romantic"],
  zara: ["Romantic", "Classic"],
  ella: ["Minimal", "Classic"],
  priya: ["Romantic", "Boho"],
};

export function itemMeta(item: Item) {
  const m = meta[item.id];
  if (m) return { category: m[0], color: m[1], days: m[2] };
  return {
    category: item.category ?? "Accessories",
    color: item.color ?? "Neutral",
    days: item.days ?? 0,
  };
}

export function sizeBucket(item: Item) {
  const { category } = itemMeta(item);
  const size = item.size.trim();
  if (category === "Shoes") return [7.5, 8].includes(parseFloat(size)) ? "Shoes 7.5–8" : "Other";
  if (size.toLowerCase() === "one size") return "One size";
  if (size === "28") return "Waist 28";
  if (size === "4" || size === "6") return "US 4–6";
  const upper = size.toUpperCase();
  return sizes.includes(upper) ? upper : "Other";
}

/** Computed on demand so seller-created listings show up as brand options. */
export const getBrands = () =>
  [...new Set(outfits.flatMap((o) => o.items.map((i) => i.brand)))].sort((a, b) =>
    a.localeCompare(b),
  );

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

const rank: Record<Status, number> = { available: 0, pending: -0.5, sold: -1 };

export interface ItemHit {
  outfit: Outfit;
  item: Item;
  status: Status;
  score: number;
  days: number;
  /** Miles from the browsing location, when both are known. */
  miles: number | null;
}
export interface LookHit {
  outfit: Outfit;
  hits: ItemHit[];
  score: number;
  days: number;
  minPrice: number;
  maxPrice: number;
  miles: number | null;
}

export function runSearch(s: SearchState, location: LocationPref) {
  const q = norm(s.query);
  const f = s.filters;
  const band = priceBands.find((b) => b.id === f.price);
  const items: ItemHit[] = [];

  for (const o of outfits) {
    if (f.occasion.length && !f.occasion.includes(o.occasion)) continue;
    const miles = distanceTo(location.place, o.area);
    // The distance filter needs a browsing location; looks without an area never match it.
    if (f.distance !== null && location.place && (miles === null || miles > f.distance)) continue;
    if (f.style.length && !f.style.some((x) => (o.styles ?? styleMap[o.id] ?? []).includes(x)))
      continue;
    for (const item of o.items) {
      const m = itemMeta(item);
      const status = item.status;
      if (f.category.length && !f.category.includes(m.category)) continue;
      if (f.size.length && !f.size.includes(sizeBucket(item))) continue;
      if (f.brand.length && !f.brand.includes(item.brand)) continue;
      if (f.color.length && !f.color.includes(m.color)) continue;
      if (f.condition.length && !f.condition.includes(item.condition)) continue;
      if (f.availability.length && !f.availability.includes(status)) continue;
      if (band && !(item.price >= band.min && item.price < band.max)) continue;

      let score = 0;
      if (q.length) {
        const name = norm(`${item.name} ${item.brand}`).join(" ");
        const mid = norm(`${m.category} ${m.color}`).join(" ");
        const rest = norm(
          [
            o.occasion,
            ...o.tags,
            ...(o.styles ?? styleMap[o.id] ?? []),
            o.seller,
            item.condition,
            "outfit look",
          ].join(" "),
        ).join(" ");
        let ok = true;
        for (const t of q) {
          if (name.includes(t)) score += 3;
          else if (mid.includes(t)) score += 2;
          else if (rest.includes(t)) score += 1;
          else {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      }
      items.push({ outfit: o, item, status, score: score + rank[status], days: m.days, miles });
    }
  }

  const far = (m: number | null) => m ?? Infinity;
  const cmp = (
    a: { score: number; days: number; p: number; P: number; miles: number | null },
    b: typeof a,
  ) => {
    if (s.sort === "distance") return far(a.miles) - far(b.miles) || b.score - a.score;
    if (s.sort === "newest") return a.days - b.days;
    if (s.sort === "price-asc") return a.p - b.p;
    if (s.sort === "price-desc") return b.P - a.P;
    return b.score - a.score;
  };

  const sortedItems = [...items].sort((a, b) =>
    cmp({ ...a, p: a.item.price, P: a.item.price }, { ...b, p: b.item.price, P: b.item.price }),
  );

  const looks: LookHit[] = outfits.flatMap((o) => {
    const hits = items.filter((h) => h.outfit.id === o.id);
    if (!hits.length) return [];
    const prices = hits.map((h) => h.item.price);
    return [
      {
        outfit: o,
        hits,
        score: Math.max(...hits.map((h) => h.score)),
        days: Math.min(...hits.map((h) => h.days)),
        minPrice: Math.min(...prices),
        maxPrice: Math.max(...prices),
        miles: hits[0].miles,
      },
    ];
  });
  looks.sort((a, b) =>
    cmp({ ...a, p: a.minPrice, P: a.maxPrice }, { ...b, p: b.minPrice, P: b.maxPrice }),
  );

  return { items: sortedItems, looks };
}
