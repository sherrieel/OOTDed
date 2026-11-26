import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { outfits, registerOutfit, type Outfit } from "./data";
import { newDraft, type Draft } from "./sell";
import { emptyAddress, type Address, type Order } from "./commerce";
import { SAMPLE_BUYERS, makeSale, seedSales, type Sale } from "./sales";
import { effectiveStatus } from "./data";
import { newFilters, newSearch, type ArrayKey, type Filters, type SearchState } from "./search";

type SearchPatch = Omit<Partial<SearchState>, "filters"> & { filters?: Partial<Filters> };

interface Store {
  occasion: string;
  setOccasion: (o: string) => void;
  savedOutfits: Set<string>;
  savedItems: Set<string>;
  toggleOutfit: (id: string) => void;
  toggleItem: (id: string) => void;
  bag: string[];
  addToBag: (id: string) => void;
  removeFromBag: (id: string) => void;
  purchased: Set<string>;
  purchase: (ids: string[]) => void;
  search: SearchState;
  patchSearch: (patch: Partial<SearchState>) => void;
  /** Replace the whole search state (used by links into Search). */
  applySearch: (patch: SearchPatch) => void;
  toggleFilter: (key: ArrayKey, value: string) => void;
  setPrice: (id: string | null) => void;
  clearFilter: (key: ArrayKey | "price", value?: string) => void;
  resetFilters: () => void;
  resetSearch: () => void;
  recents: string[];
  addRecent: (q: string) => void;
  removeRecent: (q: string) => void;
  clearRecents: () => void;
  draft: Draft;
  setDraft: (fn: (d: Draft) => Draft) => void;
  resetDraft: () => void;
  listings: Outfit[];
  publish: (o: Outfit) => void;
  orders: Order[];
  address: Address;
  setAddress: (a: Address) => void;
  paymentId: string;
  setPaymentId: (id: string) => void;
  /** Records the order, marks every purchased piece Sold and clears them from the bag. */
  placeOrder: (o: Order) => void;
  boards: Board[];
  createBoard: (name: string) => string;
  deleteBoard: (id: string) => void;
  toggleBoardMember: (boardId: string, kind: "outfit" | "item", id: string) => void;
  profile: Profile;
  setProfile: (patch: Partial<Profile>) => void;
  sales: Sale[];
  updateSale: (id: string, fn: (s: Sale) => Sale) => void;
  /** Simulates a buyer purchasing one of your available pieces. Returns false if there is nothing to sell. */
  simulateSale: () => boolean;
}

export interface Board {
  id: string;
  name: string;
  outfits: string[];
  items: string[];
}
export interface Profile {
  displayName: string;
  bio: string;
  photo?: string;
  shipFrom: { city: string; state: string; zip: string };
}
export const defaultProfile: Profile = {
  displayName: "Your Closet",
  bio: "Rewearing is the new wearing. Everything here is lightly worn and honestly described.",
  shipFrom: { city: "", state: "", zip: "" },
};
const defaultBoards = (): Board[] =>
  ["Vacation", "Graduation", "Birthday", "Everyday Style"].map((name) => ({
    id: `b-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name,
    outfits: [],
    items: [],
  }));

const Ctx = createContext<Store | null>(null);

const KEY = "ootded:v1";
interface Persisted {
  savedOutfits: string[];
  savedItems: string[];
  bag: string[];
  purchased: string[];
  recents: string[];
  listings: Outfit[];
  orders: Order[];
  address: Address;
  paymentId: string;
  boards: Board[];
  profile: Profile;
  sales: Sale[];
  occasion: string;
  search: SearchState;
}
function load(): Partial<Persisted> {
  try {
    const saved: Partial<Persisted> = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // Published looks live in the shared marketplace data, so restore them before first render.
    saved.listings?.forEach((l) => outfits.some((o) => o.id === l.id) || outfits.unshift(l));
    return saved;
  } catch {
    return {};
  }
}
const restored = load();

const DRAFT_KEY = "ootded:draft";
/** The listing draft is kept separately (it holds photos) and dropped once it has been published. */
function loadDraft(): Draft {
  try {
    const d: Draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
    if (d && !d.publishedId) return { ...newDraft(), ...d, scanning: false };
  } catch {
    /* ignore a corrupt draft */
  }
  return newDraft();
}

const toggle = (set: Set<string>, id: string) => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [occasion, setOccasion] = useState(restored.occasion ?? "For You");
  const [savedOutfits, setSavedOutfits] = useState<Set<string>>(new Set(restored.savedOutfits));
  const [savedItems, setSavedItems] = useState<Set<string>>(new Set(restored.savedItems));
  const [bag, setBag] = useState<string[]>(restored.bag ?? []);
  const [purchased, setPurchased] = useState<Set<string>>(new Set(restored.purchased));
  const [search, setSearch] = useState<SearchState>(() => ({
    ...newSearch(),
    ...restored.search,
    filters: { ...newFilters(), ...restored.search?.filters },
  }));
  const [recents, setRecents] = useState<string[]>(
    restored.recents ?? ["Satin dress", "Sézane", "Birthday"],
  );

  const [draft, setDraftState] = useState<Draft>(loadDraft);
  const [orders, setOrders] = useState<Order[]>(restored.orders ?? []);
  const [address, setAddressState] = useState<Address>(restored.address ?? emptyAddress);
  const [paymentId, setPaymentIdState] = useState<string>(restored.paymentId ?? "visa");
  const [boards, setBoards] = useState<Board[]>(restored.boards ?? defaultBoards());
  const [profile, setProfileState] = useState<Profile>(restored.profile ?? defaultProfile);
  const [sales, setSales] = useState<Sale[]>(restored.sales ?? seedSales());
  const [listings, setListings] = useState<Outfit[]>(restored.listings ?? []);

  useEffect(() => {
    const data: Persisted = {
      savedOutfits: [...savedOutfits],
      savedItems: [...savedItems],
      bag,
      purchased: [...purchased],
      recents,
      listings,
      orders,
      address,
      paymentId,
      boards,
      profile,
      sales,
      occasion,
      search,
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage full or unavailable: keep working in memory */
    }
  }, [
    savedOutfits,
    savedItems,
    bag,
    purchased,
    recents,
    listings,
    orders,
    address,
    paymentId,
    boards,
    profile,
    sales,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* photos can exceed storage; the draft then lives in memory only */
    }
  }, [draft]);

  const patchFilters = (fn: (f: SearchState["filters"]) => SearchState["filters"]) =>
    setSearch((s) => ({ ...s, filters: fn(s.filters) }));

  const value: Store = {
    occasion,
    setOccasion,
    savedOutfits,
    savedItems,
    toggleOutfit: (id) => {
      if (savedOutfits.has(id))
        setBoards((bs) => bs.map((b) => ({ ...b, outfits: b.outfits.filter((x) => x !== id) })));
      setSavedOutfits((s) => toggle(s, id));
    },
    toggleItem: (id) => {
      if (savedItems.has(id))
        setBoards((bs) => bs.map((b) => ({ ...b, items: b.items.filter((x) => x !== id) })));
      setSavedItems((s) => toggle(s, id));
    },
    bag,
    addToBag: (id) => setBag((b) => (b.includes(id) ? b : [...b, id])),
    removeFromBag: (id) => setBag((b) => b.filter((x) => x !== id)),
    purchased,
    purchase: (ids) => {
      setPurchased((p) => new Set([...p, ...ids]));
      setBag((b) => b.filter((x) => !ids.includes(x)));
    },
    search,
    patchSearch: (patch) => setSearch((s) => ({ ...s, ...patch })),
    applySearch: (patch) =>
      setSearch({ ...newSearch(), ...patch, filters: { ...newFilters(), ...patch.filters } }),
    toggleFilter: (key, v) =>
      patchFilters((f) => ({
        ...f,
        [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v],
      })),
    setPrice: (id) => patchFilters((f) => ({ ...f, price: f.price === id ? null : id })),
    clearFilter: (key, v) =>
      patchFilters((f) =>
        key === "price" ? { ...f, price: null } : { ...f, [key]: f[key].filter((x) => x !== v) },
      ),
    resetFilters: () => patchFilters(() => newFilters()),
    resetSearch: () => setSearch(newSearch()),
    recents,
    addRecent: (q) => {
      const t = q.trim();
      if (t)
        setRecents((r) => [t, ...r.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6));
    },
    removeRecent: (q) => setRecents((r) => r.filter((x) => x !== q)),
    clearRecents: () => setRecents([]),
    draft,
    setDraft: (fn) => setDraftState(fn),
    resetDraft: () => setDraftState(newDraft()),
    listings,
    boards,
    createBoard: (name) => {
      const clean = name.trim().slice(0, 28);
      const existing = boards.find((b) => b.name.toLowerCase() === clean.toLowerCase());
      if (existing || !clean) return existing?.id ?? "";
      const id = `b-${Date.now().toString(36)}`;
      setBoards((bs) => [...bs, { id, name: clean, outfits: [], items: [] }]);
      return id;
    },
    deleteBoard: (id) => setBoards((bs) => bs.filter((b) => b.id !== id)),
    toggleBoardMember: (boardId, kind, id) =>
      setBoards((bs) =>
        bs.map((b) => {
          if (b.id !== boardId) return b;
          const key = kind === "outfit" ? "outfits" : "items";
          return {
            ...b,
            [key]: b[key].includes(id) ? b[key].filter((x) => x !== id) : [...b[key], id],
          };
        }),
      ),
    profile,
    setProfile: (patch) => setProfileState((p) => ({ ...p, ...patch })),
    sales,
    updateSale: (id, fn) => setSales((list) => list.map((s) => (s.id === id ? fn(s) : s))),
    simulateSale: () => {
      const mine = listings.flatMap((l) => l.items.map((item) => ({ outfit: l, item })));
      const target = mine.find(({ item }) => effectiveStatus(item, purchased) === "available");
      if (!target) return false;
      const { outfit, item } = target;
      const buyer = SAMPLE_BUYERS[sales.length % SAMPLE_BUYERS.length];
      const sale = makeSale(
        {
          name: item.name,
          brand: item.brand,
          size: item.size,
          price: item.price,
          image: outfit.image,
          x: item.tag[0],
          y: item.tag[1],
          zoom: item.zoom,
          photo: item.photos?.[0],
        },
        buyer,
        { itemId: item.id },
      );
      setPurchased((p) => new Set([...p, item.id]));
      setSales((list) => [sale, ...list]);
      return true;
    },
    orders,
    address,
    setAddress: setAddressState,
    paymentId,
    setPaymentId: setPaymentIdState,
    placeOrder: (o) => {
      const ids = o.lines.map((l) => l.id);
      setPurchased((p) => new Set([...p, ...ids]));
      setBag((b) => b.filter((x) => !ids.includes(x)));
      setOrders((list) => [o, ...list]);
    },
    publish: (o) => {
      registerOutfit(o);
      setListings((l) => [o, ...l]);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("StoreProvider missing");
  return c;
}
