/**
 * Pure mapping from database rows to the app's Outfit/Item types. Kept free of the Supabase
 * client so tests can use it directly.
 */
import type { Item, Outfit, Status } from "../data";

/** Shape of one row returned by CATALOG_QUERY. Numeric columns arrive as numbers or strings. */
export interface ItemRow {
  id: string;
  position: number;
  name: string;
  brand: string;
  size: string;
  condition: string;
  price: number | string;
  retail: number | string | null;
  status: Status | "hidden";
  times_worn: number;
  measurements: string;
  flaws: string;
  description: string;
  category: string;
  color: string;
  tag_x: number | string;
  tag_y: number | string;
  zoom: number | string;
  untagged: boolean;
  created_at: string;
  item_photos: { path: string; position: number }[];
}
export interface OutfitRow {
  id: string;
  seller_id: string;
  image_path: string;
  caption: string;
  occasion: string;
  tags: string[];
  styles: string[];
  is_tall: boolean;
  created_at: string;
  seller: {
    username: string;
    location: string;
    rating: number | string;
    sales_count: number;
    reply_note: string;
    is_demo: boolean;
  } | null;
  items: ItemRow[];
}

export const CATALOG_QUERY = `
  id, seller_id, image_path, caption, occasion, tags, styles, is_tall, created_at,
  seller:profiles!outfits_seller_id_fkey ( username, location, rating, sales_count, reply_note, is_demo ),
  items (
    id, position, name, brand, size, condition, price, retail, status, times_worn,
    measurements, flaws, description, category, color, tag_x, tag_y, zoom, untagged, created_at,
    item_photos ( path, position )
  )
`;

const DAY = 24 * 60 * 60 * 1000;
const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export function toItem(row: ItemRow, now = Date.now()): Item {
  const photos = [...row.item_photos].sort(byPosition).map((p) => p.path);
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    size: row.size,
    condition: row.condition,
    price: Number(row.price),
    retail: Number(row.retail ?? 0),
    status: row.status as Status,
    worn: row.times_worn,
    measure: row.measurements,
    flaws: row.flaws,
    desc: row.description,
    tag: [Number(row.tag_x), Number(row.tag_y)],
    zoom: Number(row.zoom),
    category: row.category,
    color: row.color,
    days: Math.max(0, Math.floor((now - Date.parse(row.created_at)) / DAY)),
    photos: photos.length ? photos : undefined,
    untagged: row.untagged || undefined,
  };
}

export function toOutfit(row: OutfitRow, now = Date.now()): Outfit {
  return {
    id: row.id,
    image: row.image_path,
    seller: `@${row.seller?.username ?? "unknown"}`,
    location: row.seller?.location ?? "",
    rating: Number(row.seller?.rating ?? 0),
    sales: row.seller?.sales_count ?? 0,
    reply: row.seller?.reply_note ?? "",
    occasion: row.occasion,
    tags: row.tags,
    caption: row.caption,
    tall: row.is_tall,
    styles: row.styles,
    sellerId: row.seller_id,
    demoSeller: row.seller?.is_demo ?? false,
    items: [...row.items]
      .filter((i) => i.status !== "hidden")
      .sort(byPosition)
      .map((i) => toItem(i, now)),
  };
}
