import { effectiveStatus, type Item, type Outfit } from "./data";

export interface Address {
  name: string;
  email: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
}
export const emptyAddress: Address = {
  name: "",
  email: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  zip: "",
  phone: "",
};

/** Payments are simulated. These are labelled test methods; no card data is ever collected. */
export interface PaymentMethod {
  id: string;
  label: string;
  detail: string;
  approves: boolean;
}
export const PAYMENT_METHODS: PaymentMethod[] = [
  { id: "visa", label: "Visa ending 4242", detail: "Test card · approved", approves: true },
  { id: "pay", label: "OOTDed Pay", detail: "Demo balance · approved", approves: true },
  {
    id: "declined",
    label: "Mastercard ending 0002",
    detail: "Test card · will be declined",
    approves: false,
  },
];

export interface OrderLine {
  id: string;
  name: string;
  brand: string;
  size: string;
  price: number;
  seller: string;
}
export interface Order {
  id: string;
  number: string;
  placedAt: string;
  lines: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
  address: Address;
  payment: string;
}

export const SHIP_FLAT = 6.5;
export const FREE_SHIPPING_AT = 75;
export const usd = (n: number) => `$${n.toFixed(2)}`;

/** Can this piece be bought right now? */
export function availability(
  outfit: Outfit,
  item: Item,
  purchased: Set<string>,
  /** Pieces reserved for this shopper because the seller accepted their request. */
  heldForMe?: Set<string>,
): { ok: boolean; reason: string } {
  if (outfit.mine) return { ok: false, reason: "This is your own listing" };
  const status = effectiveStatus(item, purchased);
  if (status === "sold") return { ok: false, reason: "Sold" };
  if (status === "reserved" && !heldForMe?.has(item.id))
    return { ok: false, reason: "Reserved for another buyer" };
  return { ok: true, reason: "" };
}

export interface Entry {
  outfit: Outfit;
  item: Item;
}
export interface Group {
  seller: string;
  outfitId: string;
  entries: Entry[];
  subtotal: number;
  shipping: number;
  toFree: number;
}

/** One shipment per seller: flat $6.50, free once that seller's items reach $75. */
export function groupBySeller(entries: Entry[]): Group[] {
  const map = new Map<string, Group>();
  for (const e of entries) {
    const g = map.get(e.outfit.id) ?? {
      seller: e.outfit.seller,
      outfitId: e.outfit.id,
      entries: [],
      subtotal: 0,
      shipping: 0,
      toFree: 0,
    };
    g.entries.push(e);
    g.subtotal = Math.round((g.subtotal + e.item.price) * 100) / 100;
    map.set(e.outfit.id, g);
  }
  return [...map.values()].map((g) => ({
    ...g,
    shipping: g.subtotal >= FREE_SHIPPING_AT ? 0 : SHIP_FLAT,
    toFree: Math.max(0, Math.round((FREE_SHIPPING_AT - g.subtotal) * 100) / 100),
  }));
}

export function totals(entries: Entry[]) {
  const groups = groupBySeller(entries);
  const subtotal = groups.reduce((n, g) => n + g.subtotal, 0);
  const shipping = groups.reduce((n, g) => n + g.shipping, 0);
  return { groups, subtotal, shipping, total: Math.round((subtotal + shipping) * 100) / 100 };
}

export function addBusinessDays(d: Date, n: number) {
  const out = new Date(d);
  while (n > 0) {
    out.setDate(out.getDate() + 1);
    if (out.getDay() !== 0 && out.getDay() !== 6) n -= 1;
  }
  return out;
}
const fmt = (d: Date) =>
  d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
/** Sellers ship within 2 business days; delivery takes 3 to 5 more. */
export const etaRange = (from: Date) =>
  `${fmt(addBusinessDays(from, 5))} – ${fmt(addBusinessDays(from, 7))}`;
export const shipByDate = (from: Date) => fmt(addBusinessDays(from, 2));
export const orderDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

export const newOrderNumber = () => `OOT-${Math.floor(10000 + Math.random() * 89999)}`;

export function validateAddress(a: Address) {
  const e: Partial<Record<keyof Address, string>> = {};
  if (!a.name.trim()) e.name = "Enter the recipient's full name.";
  if (!/^\S+@\S+\.\S+$/.test(a.email.trim())) e.email = "Enter a valid email for order updates.";
  if (!a.line1.trim()) e.line1 = "Enter a street address.";
  if (!a.city.trim()) e.city = "Enter a city.";
  if (!a.state.trim()) e.state = "Enter a state.";
  if (!/^\d{5}$/.test(a.zip.trim())) e.zip = "Enter a 5-digit ZIP code.";
  return e;
}
