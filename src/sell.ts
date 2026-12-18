import { outfits, type Item, type Outfit } from "./data";
import type { Place } from "./location";
import { itemMeta } from "./search";

export const STEPS = ["Photos", "Pieces", "Details", "Condition", "Price", "Preview"] as const;
export const CATEGORIES = [
  "Dresses",
  "Tops",
  "Bottoms",
  "Outerwear",
  "Bags",
  "Shoes",
  "Accessories",
];
export const CONDITIONS: { value: string; hint: string }[] = [
  { value: "Like new", hint: "Worn once or twice, no visible wear" },
  { value: "Excellent", hint: "Worn a few times, barely noticeable wear" },
  { value: "Very good", hint: "Regularly worn, minor signs of use" },
  { value: "Good", hint: "Visible wear, fully functional" },
];
export const FLAW_TYPES = [
  "Stains",
  "Tears or holes",
  "Missing or broken hardware",
  "Alterations",
  "Fading or pilling",
  "Scuffs or creases",
  "Odor",
];
export const SIZE_QUICK = ["XS", "S", "M", "L", "XL", "One size"];
export const OCCASION_OPTIONS = [
  "Vacation",
  "Graduation",
  "Birthday",
  "Date Night",
  "Wedding Guest",
  "Everyday",
];

export interface DraftItem {
  id: string;
  selected: boolean;
  /** Tag position on the outfit photo, in percent. */
  x: number;
  y: number;
  source: "detected" | "manual" | "photo";
  category: string;
  color: string;
  title: string;
  titleTouched: boolean;
  desc: string;
  descTouched: boolean;
  reviewed: boolean;
  brand: string;
  noBrand: boolean;
  size: string;
  measure: string;
  condition: string;
  worn: string;
  retail: string;
  flawTypes: string[];
  noFlaws: boolean;
  flawNote: string;
  /** Photos of the piece as it is today (data URLs). */
  photos: string[];
  /** Product-photo mode: the photo this item was created from. */
  photo?: string;
  price: string;
  /** The seller is open to offers on the asking price. */
  negotiable: boolean;
}

export interface Draft {
  step: number;
  mode: "outfit" | "products";
  outfitPhoto: string | null;
  isSample: boolean;
  scanning: boolean;
  scanned: boolean;
  occasion: string;
  caption: string;
  items: DraftItem[];
  confirmed: boolean;
  publishedId: string | null;
  /** Approximate area shown to buyers (a city, never an address). */
  area: Place | null;
  pickup: boolean;
  shipping: boolean;
}

export const newDraft = (): Draft => ({
  step: 1,
  mode: "outfit",
  outfitPhoto: null,
  isSample: false,
  scanning: false,
  scanned: false,
  occasion: "",
  caption: "",
  items: [],
  confirmed: false,
  publishedId: null,
  area: null,
  pickup: true,
  shipping: false,
});

/* ---------- Image helpers ---------- */

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(file);
  });

/** Center-crops an image to the given width/height ratio and downsizes it. */
export function coverCrop(img: HTMLImageElement, ratio: number, outW: number): string {
  const sw = img.width / img.height > ratio ? img.height * ratio : img.width;
  const sh = img.width / img.height > ratio ? img.height : img.width / ratio;
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = Math.round(outW / ratio);
  canvas
    .getContext("2d")!
    .drawImage(
      img,
      (img.width - sw) / 2,
      (img.height - sh) / 2,
      sw,
      sh,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  return canvas.toDataURL("image/jpeg", 0.85);
}

/** Outfit photos are stored at the same 2:3 ratio the rest of the app uses so tags line up everywhere. */
export async function fileToOutfitPhoto(file: File) {
  return coverCrop(await loadImage(await readFile(file)), 848 / 1264, 848);
}
export async function fileToAvatar(file: File) {
  return coverCrop(await loadImage(await readFile(file)), 1, 320);
}
export async function fileToProductPhoto(file: File) {
  return coverCrop(await loadImage(await readFile(file)), 4 / 5, 640);
}

/** A 4:5 close-up of part of a photo, used for sample product photos. */
export async function cropAround(src: string, x: number, y: number, zoom: number) {
  const img = await loadImage(src);
  const w = img.width / zoom;
  const h = w * 1.25;
  const sx = Math.min(Math.max(0, (x / 100) * img.width - w / 2), img.width - w);
  const sy = Math.min(Math.max(0, (y / 100) * img.height - h / 2), img.height - h);
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 800;
  canvas.getContext("2d")!.drawImage(img, sx, sy, w, Math.min(h, img.height - sy), 0, 0, 640, 800);
  return canvas.toDataURL("image/jpeg", 0.85);
}

const PALETTE: Record<string, [number, number, number][]> = {
  Black: [[34, 34, 34]],
  White: [[242, 242, 242]],
  Neutral: [[216, 195, 165]],
  Brown: [[107, 74, 54]],
  Red: [[179, 38, 46]],
  Pink: [[229, 169, 180]],
  Green: [[157, 179, 155]],
  Yellow: [[230, 195, 92]],
  Burgundy: [[112, 44, 58]],
  // Navy and denim both read as "Blue" to shoppers.
  Blue: [
    [79, 107, 143],
    [38, 52, 88],
    [150, 176, 207],
  ],
};

/** Average color around a point on the photo, snapped to the marketplace color names. */
export function sampleColor(img: HTMLImageElement, x: number, y: number): string {
  try {
    const w = 80;
    const h = Math.round((w * img.height) / img.width);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const r = 3;
    const cx = Math.round((x / 100) * w);
    const cy = Math.round((y / 100) * h);
    const { data } = ctx.getImageData(Math.max(0, cx - r), Math.max(0, cy - r), r * 2, r * 2);
    let R = 0,
      G = 0,
      B = 0;
    const n = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      R += data[i];
      G += data[i + 1];
      B += data[i + 2];
    }
    R /= n;
    G /= n;
    B /= n;
    let best = "Neutral";
    let bestD = Infinity;
    for (const [name, refs] of Object.entries(PALETTE)) {
      for (const [pr, pg, pb] of refs) {
        const d = (R - pr) ** 2 + (G - pg) ** 2 + (B - pb) ** 2;
        if (d < bestD) {
          bestD = d;
          best = name;
        }
      }
    }
    return best;
  } catch {
    return "Neutral";
  }
}

/* ---------- Simulated AI ---------- */

export interface Sample {
  id: string;
  label: string;
  image: string;
  /** Where the simulated detector "finds" pieces in this photo. */
  detections: { x: number; y: number; category: string }[];
}

export const SAMPLES: Sample[] = [
  {
    id: "a",
    label: "Sundress look",
    image: "f1531.png",
    detections: [
      { x: 55, y: 50, category: "Dresses" },
      { x: 36, y: 48, category: "Bags" },
      { x: 50, y: 90, category: "Shoes" },
    ],
  },
  {
    id: "b",
    label: "Blazer look",
    image: "0e2bb.png",
    detections: [
      { x: 52, y: 32, category: "Tops" },
      { x: 57, y: 40, category: "Outerwear" },
      { x: 50, y: 62, category: "Bottoms" },
      { x: 36, y: 48, category: "Bags" },
    ],
  },
  {
    id: "c",
    label: "Navy suiting",
    image: "86500.png",
    detections: [
      { x: 50, y: 32, category: "Tops" },
      { x: 50, y: 62, category: "Bottoms" },
    ],
  },
];

/** Generic spots used for uploaded photos; the seller moves, removes or adds tags. */
const DEFAULT_SPOTS = [
  { x: 50, y: 32, category: "Tops" },
  { x: 50, y: 62, category: "Bottoms" },
  { x: 50, y: 91, category: "Shoes" },
  { x: 30, y: 52, category: "Bags" },
];

const NOUN: Record<string, string> = {
  Dresses: "dress",
  Tops: "top",
  Bottoms: "bottoms",
  Outerwear: "jacket",
  Bags: "bag",
  Shoes: "shoes",
  Accessories: "accessory",
};
export const suggestTitle = (category: string, color: string) =>
  `${color} ${NOUN[category] ?? "piece"}`;
export const suggestDesc = (category: string, color: string, occasion: string) =>
  `${color} ${NOUN[category] ?? "piece"} worn in my ${occasion ? occasion.toLowerCase() + " " : ""}outfit.`;

let counter = 0;
export function blankItem(
  partial: Partial<DraftItem> & Pick<DraftItem, "category" | "color">,
): DraftItem {
  counter += 1;
  return {
    id: `d${Date.now().toString(36)}${counter}`,
    selected: true,
    x: 50,
    y: 50,
    source: "manual",
    title: suggestTitle(partial.category, partial.color),
    titleTouched: false,
    desc: "",
    descTouched: false,
    reviewed: false,
    brand: "",
    noBrand: false,
    size: "",
    measure: "",
    condition: "",
    worn: "",
    retail: "",
    flawTypes: [],
    noFlaws: false,
    flawNote: "",
    photos: [],
    price: "",
    negotiable: false,
    ...partial,
  };
}

/** Simulates the "AI" pass: finds likely pieces, then reads each piece's dominant color from the photo. */
export async function detectItems(
  photo: string,
  spots: { x: number; y: number; category: string }[],
): Promise<DraftItem[]> {
  const img = await loadImage(photo);
  return spots.map((s) =>
    blankItem({ ...s, source: "detected", color: sampleColor(img, s.x, s.y) }),
  );
}
export const defaultSpots = DEFAULT_SPOTS;

/* ---------- Pricing and validation ---------- */

const cents = (n: number) => Math.round(n * 100) / 100;
export const parsePrice = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) && n > 0 ? cents(n) : 0;
};

/** What similar pieces sell for on OOTDed today. */
export function similarRange(category: string) {
  const prices = outfits
    .filter((o) => !o.mine)
    .flatMap((o) => o.items)
    .filter((i) => itemMeta(i).category === category)
    .map((i) => i.price);
  return prices.length
    ? { min: Math.min(...prices), max: Math.max(...prices), n: prices.length }
    : null;
}

export const selected = (d: Draft) => d.items.filter((i) => i.selected);
export const detailsDone = (i: DraftItem) =>
  i.reviewed &&
  i.title.trim() !== "" &&
  (i.noBrand || i.brand.trim() !== "") &&
  i.size.trim() !== "" &&
  i.condition !== "" &&
  i.worn.trim() !== "" &&
  Number(i.worn) >= 0;
export const conditionDone = (i: DraftItem) =>
  i.noFlaws || (i.flawTypes.length > 0 && i.flawNote.trim() !== "");
export const priceDone = (i: DraftItem) => parsePrice(i.price) > 0;

export function stepValid(d: Draft, step: number) {
  const items = selected(d);
  switch (step) {
    case 1:
      return d.mode === "outfit" ? !!d.outfitPhoto : d.items.length > 0;
    case 2:
      return items.length > 0 && (d.mode === "products" || d.occasion !== "");
    case 3:
      return items.length > 0 && items.every(detailsDone);
    case 4:
      return items.every(conditionDone);
    case 5:
      return items.every(priceDone) && !!d.area && (d.pickup || d.shipping);
    default:
      return d.confirmed;
  }
}

export const flawText = (i: DraftItem) =>
  i.noFlaws
    ? "No flaws disclosed by the seller."
    : `${i.flawTypes.join(", ")}. ${i.flawNote.trim()}`;

/** Turns the draft into a real look + listings that the rest of the app understands. */
export function buildOutfit(
  d: Draft,
  id: string,
  seller: { username: string; location: string },
): Outfit {
  const items = selected(d);
  const photoMode = d.mode === "products";
  const listed: Item[] = items.map((i, n) => ({
    id: `${id}-${n + 1}`,
    name: i.title.trim(),
    brand: i.noBrand ? "Unbranded" : i.brand.trim(),
    size: i.size.trim(),
    condition: i.condition,
    price: parsePrice(i.price),
    retail: parsePrice(i.retail),
    status: "available",
    worn: Number(i.worn),
    measure: i.measure.trim() || "Not provided",
    flaws: flawText(i),
    desc: i.desc.trim() || suggestDesc(i.category, i.color, d.occasion),
    tag: [i.x, i.y],
    zoom: ["Bags", "Shoes", "Accessories"].includes(i.category) ? 3.2 : 2,
    category: i.category,
    color: i.color,
    days: 0,
    untagged: photoMode,
    negotiable: i.negotiable,
    photos: photoMode ? [i.photo!, ...i.photos] : i.photos.length ? i.photos : undefined,
  }));
  return {
    id,
    image: photoMode ? items[0].photo! : d.outfitPhoto!,
    seller: `@${seller.username}`,
    location: d.area?.label || seller.location || "United States",
    area: d.area ?? undefined,
    pickup: d.pickup,
    shipping: d.shipping,
    rating: 0,
    sales: 0,
    reply: "New to OOTDed",
    occasion: d.occasion || "Everyday",
    tags: [d.occasion || "Everyday", "New listing"],
    caption:
      d.caption.trim() ||
      `Selling the pieces from my ${(d.occasion || "everyday").toLowerCase()} outfit.`,
    tall: !photoMode,
    items: listed,
    styles: [],
    mine: true,
  };
}
