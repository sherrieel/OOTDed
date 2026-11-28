import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  itemById,
  outfits,
  registerOutfit,
  removeFromCatalog,
  setMine,
  setMyListings,
  type Outfit,
} from "./data";
import { newDraft, type Draft } from "./sell";
import { emptyAddress, type Address, type Order } from "./commerce";
import { SAMPLE_BUYERS, makeSale, seedSales, type Sale } from "./sales";
import { effectiveStatus, type Status } from "./data";
import * as remote from "./api/saves";
import * as social from "./api/social";
import { photoPath, removePhotos, uploadPhoto } from "./api/photos";
import { DEFAULT_BACKGROUND, legacyLayout, newElement, type BoardElement } from "./board";
import { hasSignals, recommend } from "./recommend";
import * as reqs from "./api/requests";
import { deleteListing, updateListing, type ListingEdits } from "./api/listings";
import { newFilters, newSearch, type ArrayKey, type Filters, type SearchState } from "./search";
import type { Account } from "./api/profile";
import type { Gate } from "./auth";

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
  /** Adds a look or piece to a moodboard's canvas, or takes it off. */
  toggleBoardMember: (boardId: string, kind: "outfit" | "item", id: string) => void;
  /** Saves a moodboard's canvas (and background). Resolves when the database has it. */
  updateBoard: (boardId: string, elements: BoardElement[], background?: string) => Promise<void>;
  /** Stores an inspiration image (data URL) and returns its URL. */
  uploadBoardImage: (dataUrl: string) => Promise<string>;
  /** False until a signed-in account's saves and moodboards have loaded from the database. */
  savesLoaded: boolean;
  /** The For You order, fixed for this visit so saving or liking doesn't reshuffle the feed. */
  forYou: { order: string[]; personalized: boolean } | null;
  /** Recalculates For You (when the person comes back to the tab). */
  refreshForYou: () => void;
  /** The signed-in account's profile, plus the profile photo kept in this browser. */
  profile: Profile;
  setPhoto: (photo: string | undefined) => void;
  /** False for guests: saving, selling and profile pages need an account. */
  signedIn: boolean;
  sales: Sale[];
  updateSale: (id: string, fn: (s: Sale) => Sale) => void;
  /** Simulates a buyer purchasing one of your available pieces. Returns false if there is nothing to sell. */
  simulateSale: () => boolean;
  /** A seller sets one of their pieces to Available, Reserved or Sold. */
  setItemStatus: (itemId: string, status: Status) => void;
  /** Likes on each look, and the looks the signed-in person liked. */
  likeCounts: Map<string, number>;
  liked: Set<string>;
  toggleLike: (outfitId: string) => void;
  /** Comments on each look (the list itself loads on the look's page). */
  commentCounts: Map<string, number>;
  adjustCommentCount: (outfitId: string, delta: number) => void;
  /** Purchase requests the person sent or received (empty offline or for guests). */
  requests: reqs.PurchaseRequest[];
  /** Each resolves to an error message, or null on success. */
  sendRequest: (itemId: string, message: string) => Promise<string | null>;
  answerRequest: (id: string, accept: boolean) => Promise<string | null>;
  cancelRequest: (id: string) => Promise<string | null>;
  /** Reserved pieces whose seller accepted this person's request: they may still buy them. */
  heldForMe: Set<string>;
  /** A seller edits or removes one of their pieces. Each resolves to an error message, or null. */
  saveListing: (itemId: string, edits: ListingEdits) => Promise<string | null>;
  removeListing: (itemId: string) => Promise<string | null>;
  /** The last failed database update (shown to the person), if any. */
  syncError: string | null;
  clearSyncError: () => void;
}

/** A moodboard: a collage canvas of looks, pieces and inspiration images. */
export interface Board {
  id: string;
  name: string;
  background: string;
  elements: BoardElement[];
}
export interface Profile {
  username: string;
  displayName: string;
  bio: string;
  photo?: string;
  shipFrom: { city: string; state: string; zip: string };
}
const guestProfile: Profile = {
  username: "guest",
  displayName: "",
  bio: "",
  shipFrom: { city: "", state: "", zip: "" },
};
const defaultBoards = (): Board[] =>
  ["Vacation", "Graduation", "Birthday", "Everyday Style"].map((name) => ({
    id: `b-${name.toLowerCase().replace(/\s+/g, "-")}`,
    name,
    background: DEFAULT_BACKGROUND,
    elements: [],
  }));

/** Boards saved in this browser before moodboards became canvases had only lists of ids. */
type LegacyBoard = Partial<Board> & {
  id: string;
  name: string;
  outfits?: string[];
  items?: string[];
};
const upgradeBoard = (b: LegacyBoard): Board => ({
  id: b.id,
  name: b.name,
  background: b.background ?? DEFAULT_BACKGROUND,
  elements: b.elements ?? legacyLayout(b.outfits ?? [], b.items ?? []),
});

const Ctx = createContext<Store | null>(null);

/**
 * Browser storage keys. Each account gets its own copy of everything stored in the browser, so
 * people sharing a device never see each other's saves, listings or orders. The offline demo
 * ("local") keeps the original keys so existing prototype data still loads.
 */
export const storageKeys = (ns: string) =>
  ns === "local"
    ? { main: "ootded:v1", draft: "ootded:draft" }
    : { main: `ootded:v1:${ns}`, draft: `ootded:draft:${ns}` };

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
  boards: LegacyBoard[];
  /** Looks liked offline (online, likes are in the database). */
  liked?: string[];
  /** Only the photo is kept here; the rest of the profile belongs to the account. */
  profile: { photo?: string };
  sales: Sale[];
  occasion: string;
  search: SearchState;
}
function load(key: string, sellerId: string | null | undefined): Partial<Persisted> {
  let saved: Partial<Persisted> = {};
  try {
    saved = JSON.parse(localStorage.getItem(key) ?? "{}");
  } catch {
    /* ignore corrupt storage */
  }
  if (sellerId === undefined) {
    // Offline: this browser's published looks join the marketplace data before first render.
    setMyListings(saved.listings ?? []);
  } else {
    // With Supabase, listings live in the database: mark the signed-in seller's own looks.
    setMyListings([]);
    setMine(sellerId);
  }
  return saved;
}

/** The listing draft is kept separately (it holds photos) and dropped once it has been published. */
function loadDraft(key: string): Draft {
  try {
    const d: Draft = JSON.parse(localStorage.getItem(key) ?? "null");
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

export function StoreProvider({
  children,
  ns,
  account,
  onAuthRequired,
}: {
  children: ReactNode;
  /** Storage namespace: "local", "guest" or the account's user id. Remount the provider (key) when it changes. */
  ns: string;
  account: Account | null;
  onAuthRequired: (gate: Gate) => void;
}) {
  const [keys] = useState(() => storageKeys(ns));
  const online = ns !== "local";
  const [restored] = useState(() =>
    load(keys.main, online ? (account?.profileId ?? null) : undefined),
  );
  const signedIn = account !== null;
  // Signed in online, saves and moodboards live in the database (loaded below), not the browser.
  const savesInDb = online && signedIn;
  const [occasion, setOccasion] = useState(restored.occasion ?? "For You");
  const [savedOutfits, setSavedOutfits] = useState<Set<string>>(
    () => new Set(savesInDb ? [] : restored.savedOutfits),
  );
  const [savedItems, setSavedItems] = useState<Set<string>>(
    () => new Set(savesInDb ? [] : restored.savedItems),
  );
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

  const [draft, setDraftState] = useState<Draft>(() => loadDraft(keys.draft));
  const [orders, setOrders] = useState<Order[]>(restored.orders ?? []);
  const [address, setAddressState] = useState<Address>(restored.address ?? emptyAddress);
  const [paymentId, setPaymentIdState] = useState<string>(restored.paymentId ?? "visa");
  const [boards, setBoards] = useState<Board[]>(() =>
    savesInDb ? [] : (restored.boards?.map(upgradeBoard) ?? defaultBoards()),
  );
  // For You is ranked once per visit, after the person's likes and saves have loaded.
  const [savesLoaded, setSavesLoaded] = useState(!savesInDb);
  const [likesLoaded, setLikesLoaded] = useState(!online);
  const [forYou, setForYou] = useState<{ order: string[]; personalized: boolean } | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [requests, setRequests] = useState<reqs.PurchaseRequest[]>([]);
  const [requestsVersion, setRequestsVersion] = useState(0);
  useEffect(() => {
    if (!savesInDb || !account) return;
    let live = true;
    reqs
      .fetchRequests(account.profileId)
      .then((r) => live && setRequests(r))
      .catch((e: Error) => live && console.warn(e.message));
    return () => {
      live = false;
    };
  }, [savesInDb, account?.profileId, requestsVersion]);
  // Accepted requests for pieces the seller still has reserved (relisted or sold ones don't count).
  const heldForMe = new Set(
    requests
      .filter((r) => r.direction === "sent" && r.status === "accepted")
      .filter((r) => itemById(r.itemId)?.item.status === "reserved")
      .map((r) => r.itemId),
  );
  /** Runs a request action, then reloads the list. */
  const requestAction = async (work: () => Promise<void>) => {
    try {
      await work();
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally {
      setRequestsVersion((n) => n + 1);
    }
  };

  /**
   * Saves/unsaves made since this account's saves started loading ("o:<outfit id>" or
   * "i:<item id>"). The load may have been read before they reached the database, so they are
   * applied on top of it; failed ones are dropped, and the list is cleared once applied.
   */
  const pendingSaves = useRef(new Map<string, boolean>());
  // Offline there is only the demo account, so a like counts once and is kept in the browser.
  const [liked, setLiked] = useState<Set<string>>(() => new Set(online ? [] : restored.liked));
  const [likeCounts, setLikeCounts] = useState<Map<string, number>>(
    () => new Map(online ? [] : (restored.liked ?? []).map((id) => [id, 1])),
  );
  const [commentCounts, setCommentCounts] = useState<Map<string, number>>(() => new Map());
  const [reload, setReload] = useState(0);

  // Load this account's saves and moodboards; new accounts get the default moodboards once.
  useEffect(() => {
    if (!savesInDb) return;
    let live = true;
    (async () => {
      try {
        let saves = await remote.fetchSaves();
        const seededKey = `ootded:boards-seeded:${ns}`;
        // Stop if the person logged out meanwhile: the request would go out without their login.
        if (!live) return;
        if (!saves.boards.length && !localStorage.getItem(seededKey)) {
          const defaults = defaultBoards().map((b) => ({ id: crypto.randomUUID(), name: b.name }));
          // Another tab or an earlier visit may be creating them at the same moment; a duplicate
          // name just means they already exist, so carry on and load what is there.
          await remote.createBoards(defaults).catch(() => undefined);
          if (!live) return;
          saves = await remote.fetchSaves();
          // Only remember once the boards really exist, so an interrupted attempt is retried.
          if (saves.boards.length) localStorage.setItem(seededKey, "1");
        }
        if (!live) return;
        // Keep any save or unsave made while this was loading (its update may still be on its way).
        const outfitsNow = new Set(saves.outfits);
        const itemsNow = new Set(saves.items);
        for (const [key, on] of pendingSaves.current) {
          const [kind, id] = [key.slice(0, 1), key.slice(2)];
          const set = kind === "o" ? outfitsNow : itemsNow;
          if (on) set.add(id);
          else set.delete(id);
        }
        pendingSaves.current.clear();
        setSavedOutfits(outfitsNow);
        setSavedItems(itemsNow);
        setBoards(saves.boards);
        setSavesLoaded(true);
      } catch (e) {
        if (live) setSyncError((e as Error).message);
      }
    })();
    return () => {
      live = false;
    };
  }, [savesInDb, ns, reload]);

  // Likes and comment counts are public: load them for guests too.
  useEffect(() => {
    if (!online) return;
    let live = true;
    Promise.all([social.fetchLikes(), social.fetchCommentCounts()])
      .then(([likes, comments]) => {
        if (!live) return;
        const counts = new Map<string, number>();
        const mine = new Set<string>();
        for (const l of likes) {
          counts.set(l.outfitId, (counts.get(l.outfitId) ?? 0) + 1);
          if (l.profileId === account?.profileId) mine.add(l.outfitId);
        }
        setLikeCounts(counts);
        setLiked(mine);
        setCommentCounts(comments);
        setLikesLoaded(true);
      })
      .catch((e: Error) => {
        if (!live) return;
        console.warn(e.message);
        setLikesLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [online, account?.profileId, reload]);

  /**
   * Runs a database update after the screen has already changed. Updates run one at a time, in
   * order (a new moodboard must exist before a look is added to it). On failure the saves are
   * reloaded from the database and the person is told what went wrong.
   */
  const queue = useRef<Promise<void>>(Promise.resolve());
  // False once this account's store is gone (log-out): queued updates are dropped, since they
  // could only run without the person's login.
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const sync = (work: () => Promise<void>): Promise<void> => {
    if (!savesInDb) return Promise.resolve();
    queue.current = queue.current
      .then(() => (alive.current ? work() : undefined))
      .catch((e: Error) => {
        setSyncError(e.message);
        setReload((n) => n + 1);
      });
    return queue.current;
  };

  /** Ranks For You from the person's current likes, saves and styles. */
  const rankForYou = () => {
    const signals = {
      liked,
      savedOutfits,
      savedItems,
      stylePrefs: account?.stylePrefs ?? [],
      purchased,
    };
    const personalized = signedIn && hasSignals(signals);
    const list = personalized ? recommend(outfits, signals) : outfits;
    return { order: list.map((o) => o.id), personalized };
  };
  useEffect(() => {
    if (!forYou && savesLoaded && likesLoaded) setForYou(rankForYou());
    // Ranked once when ready; later likes and saves apply on the next visit or tab tap.
  }, [forYou, savesLoaded, likesLoaded]);
  const [photo, setPhoto] = useState<string | undefined>(restored.profile?.photo);
  const profile: Profile = account
    ? {
        username: account.username,
        displayName: account.displayName,
        bio: account.bio,
        shipFrom: account.shipFrom,
        photo: online ? account.avatarUrl : photo,
      }
    : guestProfile;
  // The labelled sample sale demos the seller flow offline; real accounts start with no sales.
  const [sales, setSales] = useState<Sale[]>(restored.sales ?? (ns === "local" ? seedSales() : []));
  const [listings, setListings] = useState<Outfit[]>(() =>
    online ? outfits.filter((o) => o.mine) : (restored.listings ?? []),
  );

  useEffect(() => {
    const data: Persisted = {
      liked: online ? [] : [...liked],
      // Online accounts keep these in the database instead.
      savedOutfits: savesInDb ? [] : [...savedOutfits],
      savedItems: savesInDb ? [] : [...savedItems],
      bag,
      purchased: [...purchased],
      recents,
      // Online, listings are in the database; only offline looks are kept in the browser.
      listings: online ? [] : listings,
      orders,
      address,
      paymentId,
      boards: savesInDb ? [] : boards,
      profile: { photo },
      sales,
      occasion,
      search,
    };
    try {
      localStorage.setItem(keys.main, JSON.stringify(data));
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
    photo,
    sales,
    keys,
    liked,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(keys.draft, JSON.stringify(draft));
    } catch {
      /* photos can exceed storage; the draft then lives in memory only */
    }
  }, [draft, keys]);

  const patchFilters = (fn: (f: SearchState["filters"]) => SearchState["filters"]) =>
    setSearch((s) => ({ ...s, filters: fn(s.filters) }));

  const value: Store = {
    occasion,
    setOccasion,
    savedOutfits,
    savedItems,
    toggleOutfit: (id) => {
      if (!signedIn) return onAuthRequired("save");
      const saving = !savedOutfits.has(id);
      setSavedOutfits((s) => toggle(s, id));
      pendingSaves.current.set(`o:${id}`, saving);
      sync(() =>
        remote.setSaved("outfit", id, saving).catch((e) => {
          pendingSaves.current.delete(`o:${id}`);
          throw e;
        }),
      );
    },
    toggleItem: (id) => {
      if (!signedIn) return onAuthRequired("save");
      const saving = !savedItems.has(id);
      setSavedItems((s) => toggle(s, id));
      pendingSaves.current.set(`i:${id}`, saving);
      sync(() =>
        remote.setSaved("item", id, saving).catch((e) => {
          pendingSaves.current.delete(`i:${id}`);
          throw e;
        }),
      );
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
      const id = savesInDb ? crypto.randomUUID() : `b-${Date.now().toString(36)}`;
      setBoards((bs) => [...bs, { id, name: clean, background: DEFAULT_BACKGROUND, elements: [] }]);
      sync(() => remote.createBoards([{ id, name: clean }]));
      return id;
    },
    deleteBoard: (id) => {
      const images = boards
        .find((b) => b.id === id)
        ?.elements.map((e) => photoPath(e.image))
        .filter((p) => p !== null);
      setBoards((bs) => bs.filter((b) => b.id !== id));
      sync(async () => {
        await remote.deleteBoard(id);
        await removePhotos(images ?? []);
      });
    },
    toggleBoardMember: (boardId, kind, id) => {
      const board = boards.find((b) => b.id === boardId);
      if (!board) return;
      const on = board.elements.filter((e) => e.kind === kind && e.ref === id);
      const elements = on.length
        ? board.elements.filter((e) => !on.includes(e))
        : [...board.elements, newElement(board.elements, kind, { ref: id })];
      void value.updateBoard(boardId, elements);
    },
    updateBoard: (boardId, elements, background) => {
      const before = boards.find((b) => b.id === boardId);
      if (!before) return Promise.resolve();
      const old = new Map(before.elements.map((e) => [e.id, e]));
      const changed = elements.filter((e) => {
        const o = old.get(e.id);
        return (
          !o ||
          o.x !== e.x ||
          o.y !== e.y ||
          o.w !== e.w ||
          o.rotation !== e.rotation ||
          o.z !== e.z
        );
      });
      const kept = new Set(elements.map((e) => e.id));
      const removed = before.elements.filter((e) => !kept.has(e.id));
      const bg = background && background !== before.background ? background : undefined;
      setBoards((bs) =>
        bs.map((b) => (b.id === boardId ? { ...b, elements, background: bg ?? b.background } : b)),
      );
      if (!changed.length && !removed.length && !bg) return Promise.resolve();
      // Inspiration images no longer on any board are deleted from Storage.
      const stillUsed = new Set(
        boards.flatMap((b) => (b.id === boardId ? elements : b.elements)).map((e) => e.image),
      );
      const orphans = removed
        .filter((e) => e.kind === "image" && !stillUsed.has(e.image))
        .map((e) => photoPath(e.image))
        .filter((p) => p !== null);
      return sync(async () => {
        await remote.saveBoard(
          boardId,
          changed,
          removed.map((e) => e.id),
          bg,
        );
        await removePhotos(orphans);
      });
    },
    uploadBoardImage: async (dataUrl) =>
      savesInDb && account ? uploadPhoto(dataUrl, account.userId, []) : dataUrl,
    savesLoaded,
    forYou,
    refreshForYou: () => setForYou(rankForYou()),
    profile,
    setPhoto,
    signedIn,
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
    setItemStatus: (itemId, status) => {
      const item = listings.flatMap((l) => l.items).find((i) => i.id === itemId);
      if (!item || item.status === status) return;
      const before = item.status;
      // Items are shared with the marketplace catalog, so every screen sees the change.
      item.status = status;
      setListings((l) => [...l]);
      if (!online) return;
      queue.current = queue.current
        .then(() => (alive.current ? remote.updateItemStatus(itemId, status) : undefined))
        .catch((e: Error) => {
          item.status = before;
          setListings((l) => [...l]);
          setSyncError(e.message);
        });
    },
    requests,
    heldForMe,
    sendRequest: (itemId, message) => {
      if (!signedIn) {
        onAuthRequired("request");
        return Promise.resolve(null);
      }
      if (!savesInDb) return Promise.resolve("Purchase requests need a Supabase connection.");
      return requestAction(() => reqs.requestToBuy(itemId, message));
    },
    answerRequest: (id, accept) =>
      requestAction(async () => {
        await reqs.respondToRequest(id, accept);
        const itemId = requests.find((r) => r.id === id)?.itemId;
        const found = accept && itemId ? itemById(itemId) : undefined;
        if (found) {
          found.item.status = "reserved";
          setListings((l) => [...l]);
        }
      }),
    cancelRequest: (id) => requestAction(() => reqs.cancelRequest(id)),
    saveListing: async (itemId, edits) => {
      const found = itemById(itemId);
      if (!found?.outfit.mine) return "Only the seller can edit this listing.";
      const { outfit, item } = found;
      try {
        const photos = online
          ? await updateListing(itemId, item.photos ?? [], edits, account!, outfit.image)
          : edits.photos;
        Object.assign(item, {
          name: edits.name.trim(),
          brand: edits.brand.trim(),
          size: edits.size.trim(),
          condition: edits.condition,
          price: edits.price,
          retail: edits.retail,
          desc: edits.desc.trim(),
          measure: edits.measure.trim(),
          flaws: edits.flaws.trim(),
          photos: photos.length ? photos : undefined,
        });
        setListings((l) => [...l]);
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    },
    removeListing: async (itemId) => {
      const found = itemById(itemId);
      if (!found?.outfit.mine) return "Only the seller can remove this listing.";
      try {
        if (online) await deleteListing(found.outfit, itemId);
        removeFromCatalog(found.outfit.id, itemId);
        // Keep the same look objects as the catalog (screens and later edits rely on that).
        setListings((l) => l.filter((o) => outfits.includes(o)));
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    },
    likeCounts,
    liked,
    toggleLike: (outfitId) => {
      if (!signedIn) return onAuthRequired("like");
      const liking = !liked.has(outfitId);
      setLiked((s) => toggle(s, outfitId));
      setLikeCounts((m) =>
        new Map(m).set(outfitId, Math.max(0, (m.get(outfitId) ?? 0) + (liking ? 1 : -1))),
      );
      const profileId = account!.profileId;
      sync(() => social.setLiked(outfitId, profileId, liking));
    },
    commentCounts,
    adjustCommentCount: (outfitId, delta) =>
      setCommentCounts((m) =>
        new Map(m).set(outfitId, Math.max(0, (m.get(outfitId) ?? 0) + delta)),
      ),
    syncError,
    clearSyncError: () => setSyncError(null),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("StoreProvider missing");
  return c;
}
