import { loadImage } from "./sell";

/**
 * Moodboard canvas model. Positions are percentages of the canvas, so a board looks the same at
 * any size: x/y are the element's centre (percent of width/height), w its width (percent of the
 * canvas width), rotation in degrees, z the stacking order (higher is in front).
 */
export type ElementKind = "outfit" | "item" | "image";

export interface BoardElement {
  id: string;
  kind: ElementKind;
  /** Outfit id (kind "outfit") or item id (kind "item"): keeps the link to the listing. */
  ref?: string;
  /** Uploaded inspiration image URL (kind "image"). */
  image?: string;
  x: number;
  y: number;
  w: number;
  rotation: number;
  z: number;
}

export const DEFAULT_BACKGROUND = "#f4efe8";

/** Curated canvas colours drawn from OOTDed's palette, plus a few editorial neutrals. */
export const BOARD_SWATCHES: { name: string; color: string }[] = [
  { name: "Linen", color: "#f4efe8" },
  { name: "Ivory", color: "#faf8f4" },
  { name: "Sand", color: "#e8dccb" },
  { name: "Blush", color: "#efdcd8" },
  { name: "Sage", color: "#dde3d6" },
  { name: "Mist", color: "#dfe3e8" },
  { name: "Wine", color: "#702c3a" },
  { name: "Ink", color: "#222222" },
];

export const isHexColor = (c: string) => /^#[0-9a-fA-F]{6}$/.test(c);

const DEFAULT_WIDTH: Record<ElementKind, number> = { outfit: 40, item: 30, image: 38 };

/** A new element, placed near the middle with a slight tilt, in front of everything else. */
export function newElement(
  existing: BoardElement[],
  kind: ElementKind,
  source: { ref?: string; image?: string },
): BoardElement {
  const n = existing.length;
  // Fan new pieces out around the centre so they don't land exactly on top of each other.
  const angle = n * 2.4;
  return {
    id: crypto.randomUUID(),
    kind,
    ...source,
    x: Math.round(50 + Math.cos(angle) * Math.min(18, 6 + n * 3)),
    y: Math.round(48 + Math.sin(angle) * Math.min(16, 5 + n * 3)),
    w: DEFAULT_WIDTH[kind],
    rotation: ((n * 37) % 11) - 5,
    z: existing.reduce((m, e) => Math.max(m, e.z), -1) + 1,
  };
}

/** Lays out legacy moodboard contents (looks and pieces without positions) as a loose collage. */
export function legacyLayout(outfitIds: string[], itemIds: string[]): BoardElement[] {
  const refs = [
    ...outfitIds.map((ref) => ({ kind: "outfit" as const, ref })),
    ...itemIds.map((ref) => ({ kind: "item" as const, ref })),
  ];
  return refs.map((r, n) => ({
    id: crypto.randomUUID(),
    ...r,
    x: 28 + (n % 2) * 44,
    y: Math.min(22 + (Math.floor(n / 2) % 3) * 28 + Math.floor(n / 6) * 6, 140),
    w: r.kind === "outfit" ? 40 : 32,
    rotation: ((n * 37) % 13) - 6,
    z: n,
  }));
}

/** Looks and pieces on a board (for "in N moodboards" counts and the add-to-moodboard sheet). */
export const boardRefs = (elements: BoardElement[], kind: "outfit" | "item") =>
  elements.filter((e) => e.kind === kind && e.ref).map((e) => e.ref as string);

/** Moves an element one step forward (+1) or backward (-1) in the stacking order. */
export function restack(elements: BoardElement[], id: string, step: 1 | -1): BoardElement[] {
  const order = [...elements].sort((a, b) => a.z - b.z);
  const at = order.findIndex((e) => e.id === id);
  const to = at + step;
  if (at < 0 || to < 0 || to >= order.length) return elements;
  [order[at], order[to]] = [order[to], order[at]];
  const z = new Map(order.map((e, i) => [e.id, i]));
  return elements.map((e) => ({ ...e, z: z.get(e.id)! }));
}

/** Prepares an inspiration photo: keeps its shape, at most 1200px on the long side, JPEG. */
export async function fileToInspiration(file: File): Promise<string> {
  const src = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  const img = await loadImage(src);
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}
