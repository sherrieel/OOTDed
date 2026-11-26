import { addBusinessDays } from "./commerce";
import { earnings } from "./sell";

export type SaleStatus = "awaiting" | "shipped" | "delivered" | "completed";
export const SALE_STATUS_LABEL: Record<SaleStatus, string> = {
  awaiting: "Awaiting Shipment",
  shipped: "Shipped",
  delivered: "Delivered",
  completed: "Completed",
};
export const SALE_STEPS: SaleStatus[] = ["awaiting", "shipped", "delivered", "completed"];
const CARRIER_EVENTS = ["Accepted by carrier", "In transit", "Out for delivery"];

export interface SaleLine {
  name: string;
  brand: string;
  size: string;
  price: number;
  /** Outfit photo (asset filename or URL) plus where the piece sits in it. */
  image: string;
  x: number;
  y: number;
  zoom: number;
  /** A seller-uploaded product photo, when there is one. */
  photo?: string;
}
export interface SaleEvent {
  label: string;
  at: string;
}
export interface Buyer {
  name: string;
  line1: string;
  city: string;
  state: string;
  zip: string;
}
export interface Sale {
  id: string;
  number: string;
  placedAt: string;
  status: SaleStatus;
  buyer: Buyer;
  line: SaleLine;
  itemId?: string;
  tracking: string;
  /** Carrier scans completed after the item is marked shipped (0 to 3). */
  track: number;
  events: SaleEvent[];
  shippedAt?: string;
  deliveredAt?: string;
  completedAt?: string;
  rating?: number;
  unread: boolean;
  sample: boolean;
}

export const SAMPLE_BUYERS: Buyer[] = [
  { name: "Maya Chen", line1: "418 Congress Ave", city: "Austin", state: "TX", zip: "78701" },
  { name: "Jordan Lee", line1: "77 Alder Street", city: "Portland", state: "OR", zip: "97205" },
  { name: "Priya Nair", line1: "2210 N Halsted St", city: "Chicago", state: "IL", zip: "60614" },
];

const digits = (n: number) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");
const newTracking = () => `9400 ${digits(4)} ${digits(4)} ${digits(4)} ${digits(4)} ${digits(2)}`;
const iso = () => new Date().toISOString();

export function makeSale(
  line: SaleLine,
  buyer: Buyer,
  opts: { itemId?: string; sample?: boolean } = {},
): Sale {
  const placedAt = iso();
  return {
    id: `s${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`,
    number: `SALE-${Math.floor(10000 + Math.random() * 89999)}`,
    placedAt,
    status: "awaiting",
    buyer,
    line,
    itemId: opts.itemId,
    tracking: newTracking(),
    track: 0,
    events: [{ label: "Sale confirmed · payment received", at: placedAt }],
    unread: true,
    sample: !!opts.sample,
  };
}

/** A ready-made incoming sale so fulfilment can be tried without publishing anything. */
export function seedSales(): Sale[] {
  return [
    makeSale(
      {
        name: "Wide-Leg Cream Trousers",
        brand: "Aritzia",
        size: "6",
        price: 46,
        image: "20e8e.png",
        x: 55,
        y: 70,
        zoom: 2,
      },
      SAMPLE_BUYERS[0],
      { sample: true },
    ),
  ];
}

export const saleEarnings = (s: Sale) => ({ price: s.line.price, ...earnings(s.line.price) });

/** Sellers must ship within 2 business days of the sale. */
export function shipDeadline(s: Sale) {
  const due = addBusinessDays(new Date(s.placedAt), 2);
  due.setHours(23, 59, 0, 0);
  const ms = due.getTime() - Date.now();
  const days = Math.ceil(ms / 86_400_000);
  return {
    due,
    label: due.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }),
    overdue: ms < 0,
    note:
      ms < 0
        ? "Overdue. Ship as soon as you can."
        : days <= 1
          ? "Due today. Ship soon."
          : `${days} days left`,
  };
}

export function markShipped(s: Sale): Sale {
  const at = iso();
  return {
    ...s,
    status: "shipped",
    shippedAt: at,
    track: 0,
    events: [...s.events, { label: "Marked as shipped · label scanned", at }],
  };
}

/** Prototype control that moves the simulated parcel one step along. */
export function advance(s: Sale): Sale {
  const at = iso();
  if (s.status === "shipped") {
    if (s.track < CARRIER_EVENTS.length) {
      return {
        ...s,
        track: s.track + 1,
        events: [...s.events, { label: CARRIER_EVENTS[s.track], at }],
      };
    }
    return {
      ...s,
      status: "delivered",
      deliveredAt: at,
      events: [...s.events, { label: "Delivered to buyer", at }],
    };
  }
  if (s.status === "delivered") {
    return {
      ...s,
      status: "completed",
      completedAt: at,
      rating: 5,
      events: [...s.events, { label: "Buyer confirmed delivery · payout released", at }],
    };
  }
  return s;
}

export function advanceLabel(s: Sale): string | null {
  if (s.status === "shipped")
    return s.track < CARRIER_EVENTS.length
      ? `Simulate: ${CARRIER_EVENTS[s.track].toLowerCase()}`
      : "Simulate: delivered to buyer";
  if (s.status === "delivered") return "Simulate: buyer confirms delivery";
  return null;
}

export const eventTime = (at: string) =>
  new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
