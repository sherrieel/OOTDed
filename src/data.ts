import { findPlace, type Place } from "./location";

/** Listing status, set by the seller by hand (OOTDed doesn't process or verify sales). */
export type Status = "available" | "pending" | "sold";

export interface Item {
  id: string;
  name: string;
  brand: string;
  size: string;
  condition: string;
  price: number;
  retail: number;
  status: Status;
  worn: number;
  measure: string;
  flaws: string;
  desc: string;
  tag: [number, number];
  zoom: number;
  /** Fields below exist on seller-created listings. */
  category?: string;
  color?: string;
  days?: number;
  photos?: string[];
  untagged?: boolean;
  /** The seller is open to offers on the asking price. */
  negotiable?: boolean;
}

export interface Outfit {
  id: string;
  image: string;
  seller: string;
  location: string;
  rating: number;
  sales: number;
  reply: string;
  occasion: string;
  tags: string[];
  caption: string;
  tall: boolean;
  items: Item[];
  styles?: string[];
  mine?: boolean;
  /** True for the built-in demo sellers (their messages are answered automatically). */
  demoSeller?: boolean;
  /** public.profiles id of the seller, for looks loaded from the database. */
  sellerId?: string;
  /** The seller's profile photo, when they have one. */
  sellerAvatar?: string;
  /** Approximate listing location (a city centre, never an exact address). */
  area?: Place;
  /** How buyer and seller can hand over the pieces (arranged between them). */
  pickup?: boolean;
  shipping?: boolean;
}

type ItemArgs = [
  name: string,
  brand: string,
  size: string,
  condition: string,
  price: number,
  retail: number,
  status: Status,
  worn: number,
  measure: string,
  flaws: string,
  desc: string,
  x: number,
  y: number,
  zoom: number,
];

function outfit(
  id: string,
  image: string,
  seller: string,
  location: string,
  rating: number,
  sales: number,
  reply: string,
  occasion: string,
  tags: string[],
  caption: string,
  tall: boolean,
  items: ItemArgs[],
): Outfit {
  return {
    id,
    image,
    seller,
    location,
    rating,
    sales,
    reply,
    occasion,
    tags,
    caption,
    tall,
    items: items.map((a, n) => ({
      id: `${id}-${n + 1}`,
      name: a[0],
      brand: a[1],
      size: a[2],
      condition: a[3],
      price: a[4],
      retail: a[5],
      status: a[6],
      worn: a[7],
      measure: a[8],
      flaws: a[9],
      desc: a[10],
      tag: [a[11], a[12]],
      zoom: a[13],
    })),
  };
}

const NONE = "No flaws noted. Cleaned and inspected before listing.";

export const outfits: Outfit[] = [
  outfit(
    "sofia",
    "f1531.png",
    "@sofia.m",
    "Brooklyn, NY",
    4.9,
    128,
    "Replies within a day",
    "Vacation",
    ["Vacation", "Summer", "Coastal"],
    "Worn once on our Amalfi coast week. Everything here packs light and photographs beautifully.",
    true,
    [
      [
        "Tiered Cotton Sundress",
        "Reformation",
        "S",
        "Like new",
        64,
        228,
        "available",
        1,
        'Bust 33" · Waist 28" · Length 47"',
        NONE,
        "Butter-yellow tiered midi in crinkled cotton with adjustable straps and a hidden side zip.",
        55,
        50,
        2,
      ],
      [
        "Woven Straw Tote",
        "Hereu",
        "One size",
        "Excellent",
        48,
        195,
        "pending",
        2,
        '14" W · 12" H · 5" D',
        "Light darkening on the leather handles from sun and use.",
        "Hand-woven natural straw tote with rolled leather handles and a canvas-lined interior.",
        36,
        48,
        3.2,
      ],
      [
        "Leather Slide Sandals",
        "Sézane",
        "8 / EU 38",
        "Very good",
        42,
        140,
        "available",
        3,
        'Insole 9.6"',
        "Minor scuffing at the toe strap and light footbed wear.",
        "Tan leather slides with a slim block sole, broken in and very comfortable.",
        50,
        90,
        3.2,
      ],
    ],
  ),
  outfit(
    "nia",
    "2b54d.png",
    "@nia.styles",
    "Atlanta, GA",
    4.8,
    86,
    "Replies within hours",
    "Date Night",
    ["Date Night", "Evening", "Minimal"],
    "Dinner at the little wine bar I had been saving this dress for.",
    false,
    [
      [
        "Slit Column Midi Dress",
        "Aritzia",
        "XS",
        "Excellent",
        58,
        148,
        "available",
        2,
        'Bust 32" · Waist 26" · Length 49"',
        NONE,
        "Black stretch-crepe column dress with a thin strap, bias seams and a flattering side slit.",
        53,
        48,
        2,
      ],
      [
        "Mini Leather Shoulder Bag",
        "Staud",
        "One size",
        "Like new",
        76,
        295,
        "sold",
        1,
        '9" W · 6" H · 2.5" D',
        NONE,
        "Burgundy smooth leather mini with a chain-and-leather strap and magnetic closure.",
        61,
        54,
        3.2,
      ],
    ],
  ),
  outfit(
    "emily",
    "171d6.png",
    "@emily.rose",
    "Austin, TX",
    5.0,
    41,
    "Replies within a day",
    "Graduation",
    ["Graduation", "Spring", "Ceremony"],
    "Commencement day, done. Wore the dress to the ceremony and the cap to every photo after.",
    false,
    [
      [
        "Eyelet Mini Dress",
        "Faithfull the Brand",
        "XS",
        "Like new",
        72,
        260,
        "available",
        1,
        'Bust 32" · Waist 27" · Length 33"',
        NONE,
        "White cotton eyelet mini with a fitted bodice, square neckline and a flared skirt.",
        49,
        50,
        2,
      ],
      [
        "Navy Cap with Gold Tassel",
        "Herff Jones",
        "One size",
        "Good",
        12,
        38,
        "available",
        1,
        "Fits head up to 23 in",
        "Slight bend in the board from storage.",
        "Classic graduation cap with a gold year tassel, a keepsake for the shelf or the next ceremony.",
        32,
        66,
        3.2,
      ],
      [
        "Mini Leather Crossbody",
        "Polène",
        "One size",
        "Excellent",
        140,
        340,
        "pending",
        4,
        '9" W · 6" H · 3" D',
        "Faint corner rubbing on the base.",
        "Cognac grained leather crossbody with a gold clasp and an adjustable strap.",
        65,
        53,
        3.2,
      ],
    ],
  ),
  outfit(
    "isabel",
    "0e2bb.png",
    "@isabel.jpg",
    "Chicago, IL",
    4.7,
    203,
    "Replies within a day",
    "Everyday",
    ["Everyday", "Layering", "Neutrals"],
    "My Sunday errands uniform. Every piece works on its own, too.",
    true,
    [
      [
        "Ribbed Cotton Tee",
        "Everlane",
        "M",
        "Very good",
        14,
        35,
        "available",
        6,
        'Bust 36" · Length 24"',
        "Slight fading at the hem.",
        "Soft white ribbed tee with a relaxed crew neckline.",
        52,
        32,
        2.4,
      ],
      [
        "Oversized Linen Blazer",
        "Massimo Dutti",
        "M",
        "Excellent",
        55,
        179,
        "available",
        4,
        'Shoulder 18" · Sleeve 24" · Length 29"',
        NONE,
        "Sand-coloured linen-blend blazer with one button, patch pockets and a roomy cut.",
        57,
        40,
        2,
      ],
      [
        "Straight-Leg Jeans",
        "Madewell",
        "28",
        "Very good",
        38,
        138,
        "available",
        12,
        'Waist 28" · Rise 11" · Inseam 30"',
        "Light whiskering. No tears or stains.",
        "Mid-wash rigid denim with a high rise and a clean straight leg.",
        50,
        62,
        2,
      ],
      [
        "Everyday Shoulder Bag",
        "Mansur Gavriel",
        "One size",
        "Good",
        90,
        495,
        "sold",
        20,
        '11" W · 9" H · 4" D',
        "Softened corners and light surface creasing.",
        "Tan vegetable-tanned leather shoulder bag with a slouchy silhouette.",
        36,
        48,
        3,
      ],
    ],
  ),
  outfit(
    "aisha",
    "4017d.png",
    "@aisha.wears",
    "San Francisco, CA",
    4.9,
    77,
    "Replies within hours",
    "Wedding Guest",
    ["Wedding Guest", "Garden Party", "Satin"],
    "A garden wedding in Napa. The dress moves like water and needs almost nothing with it.",
    true,
    [
      [
        "Satin Bias Slip Dress",
        "Réalisation Par",
        "S",
        "Excellent",
        88,
        290,
        "available",
        1,
        'Bust 33" · Waist 28" · Length 50"',
        NONE,
        "Sage satin bias-cut slip with adjustable straps and an elegant cowl back.",
        50,
        46,
        2,
      ],
      [
        "Strappy Leather Sandals",
        "Schutz",
        "8",
        "Very good",
        36,
        130,
        "available",
        2,
        'Insole 9.8"',
        "Light wear on the outsole.",
        "Tan leather ankle-strap sandals with a slim covered heel.",
        55,
        93,
        3.2,
      ],
    ],
  ),
  outfit(
    "chloe",
    "7478e.png",
    "@chloe.archive",
    "Detroit, MI",
    4.8,
    59,
    "Replies within a day",
    "Birthday",
    ["Birthday", "Night Out", "Velvet"],
    "Twenty-fourth birthday dinner in a very small, very loud French bistro.",
    false,
    [
      [
        "Off-Shoulder Velvet Mini",
        "Rouje",
        "S",
        "Excellent",
        76,
        245,
        "available",
        2,
        'Bust 33" · Waist 27" · Length 31"',
        NONE,
        "Deep wine velvet mini with an off-the-shoulder neckline and long sleeves.",
        50,
        45,
        2,
      ],
      [
        "Top-Handle Mini Bag",
        "Charles & Keith",
        "One size",
        "Good",
        35,
        110,
        "available",
        5,
        '8" W · 6" H · 3" D',
        "Small scratch near the clasp.",
        "Structured black mini bag with a polished clasp and detachable strap.",
        37,
        60,
        3.2,
      ],
      [
        "Pointed Leather Pumps",
        "Sam Edelman",
        "7.5",
        "Very good",
        40,
        150,
        "pending",
        3,
        'Heel 3.5" · Insole 9.5"',
        "Slight heel tip wear.",
        "Black leather pointed-toe pumps on a sleek stiletto heel.",
        47,
        93,
        3.2,
      ],
    ],
  ),
  outfit(
    "mei",
    "57284.png",
    "@mei.lin",
    "Los Angeles, CA",
    4.9,
    94,
    "Replies within hours",
    "Vacation",
    ["Vacation", "Beach", "Crochet"],
    "The cover-up I wore every single day on the Amalfi coast. Sea-salt and sunshine included.",
    false,
    [
      [
        "Crochet Beach Tunic",
        "Free People",
        "S",
        "Like new",
        42,
        128,
        "available",
        1,
        'Bust 36" · Length 31"',
        NONE,
        "Ivory open-knit crochet tunic with a leather-look belt and a relaxed fit.",
        50,
        40,
        2,
      ],
      [
        "Round Straw Tote",
        "Poolside",
        "One size",
        "Excellent",
        60,
        220,
        "sold",
        3,
        '15" W · 14" H',
        NONE,
        "Natural woven straw tote with a leather top handle and cotton lining.",
        37,
        71,
        3,
      ],
      [
        "Greek Leather Sandals",
        "Ancient Greek Sandals",
        "8",
        "Good",
        52,
        155,
        "available",
        6,
        'Insole 9.7"',
        "Soft creasing across the straps.",
        "Flat tan leather sandals with a sturdy sole.",
        50,
        93,
        3.2,
      ],
    ],
  ),
  outfit(
    "amara",
    "20e8e.png",
    "@amara.edit",
    "Ann Arbor, MI",
    4.9,
    166,
    "Replies within hours",
    "Everyday",
    ["Everyday", "Autumn", "Knitwear"],
    "Autumn in the neighbourhood. The cardigan goes with literally everything I own.",
    true,
    [
      [
        "Cropped Knit Cardigan",
        "Sézane",
        "S",
        "Excellent",
        62,
        190,
        "available",
        3,
        'Bust 34" · Length 20"',
        NONE,
        "Chocolate wool-blend cardigan with ribbed trim and gold-tone buttons.",
        68,
        46,
        2,
      ],
      [
        "Ribbed Cotton Tank",
        "Everlane",
        "S",
        "Good",
        12,
        30,
        "available",
        8,
        'Bust 32" · Length 23"',
        "Slight pilling at the underarm.",
        "White ribbed tank with a scooped neckline.",
        55,
        34,
        2.4,
      ],
      [
        "Wide-Leg Cream Trousers",
        "Aritzia",
        "6",
        "Very good",
        46,
        148,
        "available",
        5,
        'Waist 28" · Rise 12" · Inseam 31"',
        "Tiny pull near the left hem.",
        "Cream high-rise wide-leg trousers with a fluid drape.",
        55,
        70,
        2,
      ],
      [
        "Camel Leather Crossbody",
        "A.P.C.",
        "One size",
        "Excellent",
        98,
        380,
        "pending",
        6,
        '9" W · 7" H · 2" D',
        "Tiny mark on the back panel.",
        "Camel smooth leather crossbody with a slim strap and zip closure.",
        38,
        52,
        3.2,
      ],
    ],
  ),
  outfit(
    "lucia",
    "800fe.png",
    "@lucia.loves",
    "New York, NY",
    4.6,
    35,
    "Replies within a day",
    "Date Night",
    ["Date Night", "Dancing", "Satin"],
    "Salsa night in the West Village. The skirt does all the dancing.",
    true,
    [
      [
        "Red Satin Bias Midi Skirt",
        "Reformation",
        "S",
        "Like new",
        52,
        148,
        "available",
        1,
        'Waist 27" · Length 30"',
        NONE,
        "Tomato-red bias-cut satin midi skirt with a hidden side zip.",
        42,
        60,
        2,
      ],
      [
        "Mini Crossbody Bag",
        "Cuyana",
        "One size",
        "Very good",
        44,
        150,
        "available",
        4,
        '8" W · 6" H · 2" D',
        "Light wear on the strap edges.",
        "Black pebbled leather crossbody with a slim adjustable strap.",
        63,
        52,
        3.2,
      ],
    ],
  ),
  outfit(
    "zara",
    "3083d.png",
    "@zara.studio",
    "Seattle, WA",
    4.8,
    112,
    "Replies within hours",
    "Wedding Guest",
    ["Wedding Guest", "Rooftop", "Pleats"],
    "Wedding season edit. The pleats photograph beautifully in motion.",
    false,
    [
      [
        "Pleated Mauve Midi Dress",
        "Anthropologie",
        "S",
        "Excellent",
        78,
        240,
        "available",
        2,
        'Bust 34" · Waist 28" · Length 49"',
        NONE,
        "Dusty-mauve pleated midi with long sleeves and a covered-button cuff.",
        50,
        40,
        2,
      ],
      [
        "Quilted Top-Handle Bag",
        "Charles & Keith",
        "One size",
        "Very good",
        38,
        95,
        "available",
        3,
        '8" W · 6" H · 3" D',
        "Slight rubbing on one corner.",
        "Cream quilted top-handle bag with a gold chain.",
        59,
        64,
        3.2,
      ],
      [
        "Nude Slingback Heels",
        "Sam Edelman",
        "8",
        "Very good",
        45,
        140,
        "sold",
        3,
        'Heel 2.5" · Insole 9.8"',
        "Light outsole wear.",
        "Soft nude leather slingbacks with a kitten heel.",
        45,
        90,
        3.2,
      ],
    ],
  ),
  outfit(
    "ella",
    "86500.png",
    "@ella.rewear",
    "Ypsilanti, MI",
    5.0,
    24,
    "Replies within a day",
    "Graduation",
    ["Graduation", "Tailoring", "Navy"],
    "Law school hooding. Navy suiting I will wear again, just not as often.",
    false,
    [
      [
        "Tailored Waistcoat",
        "Aritzia",
        "4",
        "Excellent",
        48,
        148,
        "available",
        2,
        'Bust 34" · Waist 28" · Length 20"',
        NONE,
        "Navy waistcoat with a deep V, welt pockets and an adjustable back.",
        50,
        32,
        2,
      ],
      [
        "Wide-Leg Suit Trousers",
        "Theory",
        "4",
        "Excellent",
        72,
        295,
        "pending",
        2,
        'Waist 27" · Rise 12" · Inseam 32"',
        NONE,
        "Navy high-waisted trousers in a fluid wool-blend suiting.",
        50,
        62,
        2,
      ],
    ],
  ),
  outfit(
    "priya",
    "c21f0.png",
    "@priya.s",
    "Royal Oak, MI",
    4.9,
    70,
    "Replies within hours",
    "Birthday",
    ["Birthday", "Picnic", "Floral"],
    "Birthday picnic in the park. Floral, easy and very happy.",
    true,
    [
      [
        "Pink Ditsy Floral Sundress",
        "Doen",
        "XS",
        "Like new",
        85,
        258,
        "available",
        1,
        'Bust 32" · Waist 26" · Length 40"',
        NONE,
        "Pink cotton sundress with a smocked bodice, tie straps and a gathered skirt.",
        50,
        56,
        2,
      ],
      [
        "White Mini Crossbody",
        "Mango",
        "One size",
        "Good",
        28,
        80,
        "available",
        4,
        '7" W · 5" H',
        "Slight discolouration near the zip.",
        "White mini bag with a crossbody strap.",
        62,
        48,
        3.2,
      ],
      [
        "Strappy Block Sandals",
        "Steve Madden",
        "7.5",
        "Good",
        28,
        90,
        "sold",
        5,
        'Heel 2" · Insole 9.4"',
        "Wear on the footbed.",
        "Tan strappy sandals with a low block heel.",
        50,
        93,
        3.2,
      ],
    ],
  ),
];

/** Pickup / shipping for each demo look, and the demo pieces whose price is negotiable. */
const DEMO_DELIVERY: Record<string, [pickup: boolean, shipping: boolean]> = {
  sofia: [true, true],
  nia: [false, true],
  emily: [true, true],
  isabel: [true, true],
  aisha: [false, true],
  chloe: [true, false],
  mei: [true, true],
  amara: [true, true],
  lucia: [true, false],
  zara: [false, true],
  ella: [true, false],
  priya: [true, true],
};
const DEMO_NEGOTIABLE = new Set([
  "sofia-1",
  "nia-1",
  "isabel-2",
  "chloe-1",
  "mei-2",
  "amara-1",
  "amara-3",
  "zara-1",
  "ella-1",
  "priya-1",
]);
for (const o of outfits) {
  o.area = findPlace(o.location) ?? undefined;
  [o.pickup, o.shipping] = DEMO_DELIVERY[o.id] ?? [true, true];
  for (const i of o.items) i.negotiable = DEMO_NEGOTIABLE.has(i.id);
}

export const occasions = [
  "For You",
  "Nearby",
  "Vacation",
  "Graduation",
  "Birthday",
  "Date Night",
  "Wedding Guest",
  "Everyday",
];

export const money = (n: number) => `$${n % 1 ? n.toFixed(2) : n}`;
export const outfitById = (id: string) => outfits.find((o) => o.id === id);

/** Finds a piece and its look. Ids are opaque (seed ids like "sofia-1", UUIDs from the database). */
export function itemById(id: string) {
  for (const outfit of outfits) {
    const item = outfit.items.find((i) => i.id === id);
    if (item) return { outfit, item };
  }
  return undefined;
}

/** Where the marketplace catalog came from: the Supabase database or the bundled demo data. */
export let catalogSource: "supabase" | "bundled" = "bundled";

/**
 * Replaces the bundled demo looks with the catalog loaded from the database. The array is updated
 * in place because the rest of the app imports it directly. Looks published from this browser
 * (`mine`) are kept at the front until listings move to the database in Phase 3.
 */
export function replaceCatalog(list: Outfit[]) {
  const mine = outfits.filter((o) => o.mine);
  outfits.splice(
    0,
    outfits.length,
    ...mine,
    ...list.filter((o) => !mine.some((m) => m.id === o.id)),
  );
  catalogSource = "supabase";
}

export const statusLabel: Record<Status, string> = {
  available: "Available",
  pending: "Pending",
  sold: "Sold",
};

/** Older browser data used "reserved" for what is now "pending". */
export const toStatus = (s: string): Status =>
  s === "reserved" ? "pending" : s === "sold" ? "sold" : s === "pending" ? "pending" : "available";

/** "Local pickup · Shipping", as the seller offers them. */
export function deliveryLabel(o: Pick<Outfit, "pickup" | "shipping">) {
  const ways = [o.pickup && "Local pickup", o.shipping && "Shipping"].filter(Boolean);
  return ways.length ? ways.join(" · ") : "Ask the seller";
}

/** Background styles that frame a close-up of an item from the outfit photo (4:5 container). */
export function cropStyle(image: string, x: number, y: number, zoom: number) {
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const ih = zoom * (1264 / 848);
  const px = zoom === 1 ? 0.5 : clamp((0.5 - (x / 100) * zoom) / (1 - zoom));
  const py = clamp((0.625 - (y / 100) * ih) / (1.25 - ih));
  return {
    backgroundImage: `url("${photoUrl(image)}")`,
    backgroundSize: `${zoom * 100}% auto`,
    backgroundPosition: `${px * 100}% ${py * 100}%`,
  };
}

/**
 * URL of a file in public/assets. Uses Vite's base path so the app also works when it is
 * hosted under a sub-path (for example GitHub Pages at /OOTDed/).
 */
export const assetUrl = (file: string) => `${import.meta.env.BASE_URL}assets/${file}`;

/** Bundled asset filenames resolve to public/assets; uploaded photos are already URLs. */
export const photoUrl = (img: string) =>
  /^(data:|blob:|\/|https?:)/.test(img) ? img : assetUrl(img);

/** Marks the signed-in seller's own looks in the database catalog (null for guests). */
export function setMine(sellerId: string | null) {
  for (const o of outfits) if (o.sellerId) o.mine = !!sellerId && o.sellerId === sellerId;
}

/** Replaces the looks published from this browser by the previous account with this account's. */
export function setMyListings(list: Outfit[]) {
  for (let i = outfits.length - 1; i >= 0; i--) if (outfits[i].mine) outfits.splice(i, 1);
  outfits.unshift(...list.filter((l) => !outfits.some((o) => o.id === l.id)));
}

/** Removes a whole look, or one piece of it, from the marketplace data. */
export function removeFromCatalog(outfitId: string, itemId?: string) {
  const at = outfits.findIndex((o) => o.id === outfitId);
  if (at < 0) return;
  if (!itemId || outfits[at].items.length <= 1) outfits.splice(at, 1);
  else outfits[at].items = outfits[at].items.filter((i) => i.id !== itemId);
}

/** Adds a seller-created look to the top of the marketplace. */
export function registerOutfit(o: Outfit) {
  outfits.unshift(o);
}
