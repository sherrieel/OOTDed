import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as api from "./api/messages";
import { requestSignIn, useAuth } from "./auth";
import type { Account } from "./api/profile";
import { itemById, toStatus, type Outfit, type Status } from "./data";

/**
 * Private messages between buyers and sellers.
 *  - Supabase mode: conversations live in the database (see api/messages.ts); the inbox refreshes
 *    every 20 seconds and an open chat every 4 seconds.
 *  - Offline demo ("local"): conversations are kept in this browser.
 * Demo sellers answer automatically in both modes, so the flow can be tried end to end.
 * OOTDed never handles payments: buyer and seller arrange everything between themselves.
 */

/** The other person in a conversation. */
export interface Person {
  /** profiles.id online; the username offline. */
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  location: string;
  isDemo: boolean;
}

/** The listing a conversation is about, as it was when the conversation started. */
export interface ItemPreview {
  id: string;
  outfitId: string;
  name: string;
  brand: string;
  price: number;
  status: Status;
  image: string;
  tag: [number, number];
  zoom: number;
  photo?: string;
  area?: string;
}

export interface Conversation {
  id: string;
  other: Person;
  item: ItemPreview | null;
  createdAt: number;
  lastAt: number;
  lastBody: string | null;
  lastMine: boolean;
  unread: number;
  blockedByMe: boolean;
  blockedMe: boolean;
}

export interface Message {
  id: string;
  mine: boolean;
  body: string;
  at: number;
  pending?: boolean;
}

export const QUICK_MESSAGES = [
  "Hi! Is this still available?",
  "Would you be open to negotiating the price?",
  "Where are you located?",
  "Is local pickup available?",
];

export const SAFETY_NOTICE =
  "OOTDed connects buyers and sellers but does not process payments or provide transaction protection. Please use caution when arranging payments or meeting in person.";

export const REPORT_REASONS: { value: string; label: string }[] = [
  { value: "scam", label: "Scam or asking for payment details" },
  { value: "harassment", label: "Harassment or inappropriate messages" },
  { value: "not_as_described", label: "Item not as described" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
];

export const MESSAGE_MAX = 1000;

/** Automatic replies from demo sellers (the same rules as the database's demo_reply()). */
export function demoReply(body: string, status: Status | undefined, location: string) {
  const b = body.toLowerCase();
  if (/(negotia|lower|offer|deal|discount|best price|\$)/.test(b))
    return "I’m open to reasonable offers. What price did you have in mind?";
  if (/(pick ?up|meet)/.test(b))
    return "Local pickup works for me. A busy public spot like a coffee shop is easiest. When suits you?";
  if (/(where|locat|area|city|live)/.test(b))
    return `I’m in ${location || "the area"}. Happy to meet somewhere public nearby, or to ship if that’s easier.`;
  if (/(ship|mail|post)/.test(b))
    return "I can ship it once we’ve agreed on the details. We can sort out cost and payment here.";
  if (/(available|still have|still for sale|sold)/.test(b)) {
    if (status === "sold") return "Sorry, this one has already sold.";
    if (status === "pending")
      return "Someone’s interested, but nothing’s final yet. I’ll let you know if it falls through.";
    return "Yes, it’s still available!";
  }
  return "Thanks for your message! I’ll get back to you soon.";
}

/** The seller of a look, as a person to message. */
export function sellerOf(o: Outfit, online: boolean): Person {
  const username = o.seller.replace(/^@/, "");
  return {
    id: online ? (o.sellerId ?? "") : username,
    username,
    displayName: username,
    avatar: o.sellerAvatar,
    location: o.area?.label ?? o.location,
    isDemo: !!o.demoSeller || !online,
  };
}

/** The preview of a listed piece, taken from the catalog. */
export function previewOf(itemId: string): ItemPreview | null {
  const found = itemById(itemId);
  if (!found) return null;
  const { outfit, item } = found;
  return {
    id: item.id,
    outfitId: outfit.id,
    name: item.name,
    brand: item.brand,
    price: item.price,
    status: item.status,
    image: outfit.image,
    tag: item.tag,
    zoom: item.zoom,
    photo: item.photos?.[0],
    area: outfit.area?.label ?? outfit.location,
  };
}

/** The piece as it is now (price and status can change after the conversation started). */
export function livePreview(p: ItemPreview | null): ItemPreview | null {
  if (!p) return null;
  const now = previewOf(p.id);
  return now ? { ...p, price: now.price, status: now.status } : p;
}

function fromSnapshot(id: string | null, s: Record<string, unknown> | null): ItemPreview | null {
  if (!id || !s) return null;
  return {
    id,
    outfitId: String(s.outfit_id ?? ""),
    name: String(s.name ?? "Listing"),
    brand: String(s.brand ?? ""),
    price: Number(s.price ?? 0),
    status: toStatus(String(s.status ?? "available")),
    image: String(s.image ?? ""),
    tag: [Number(s.tag_x ?? 50), Number(s.tag_y ?? 50)],
    zoom: Number(s.zoom ?? 2),
    photo: s.photo ? String(s.photo) : undefined,
    area: s.area ? String(s.area) : undefined,
  };
}

const toConversation = (r: api.ConversationRow): Conversation => ({
  id: r.id,
  other: {
    id: r.other_id,
    username: r.other_username,
    displayName: r.other_display_name || r.other_username,
    avatar: r.other_avatar || undefined,
    location: r.other_location ?? "",
    isDemo: r.other_is_demo,
  },
  item: fromSnapshot(r.item_id, r.item_snapshot),
  createdAt: Date.parse(r.created_at),
  lastAt: Date.parse(r.last_message_at),
  lastBody: r.last_body,
  lastMine: !!r.last_mine,
  unread: r.unread,
  blockedByMe: r.blocked_by_me,
  blockedMe: r.blocked_me,
});

/* ------------------------------------ offline storage ------------------------------------ */

interface LocalConvo {
  id: string;
  other: Person;
  item: ItemPreview | null;
  createdAt: number;
  readAt: number;
  messages: Message[];
}
interface LocalState {
  convos: LocalConvo[];
  blocked: string[];
  reports: { username: string; reason: string; details: string; at: number }[];
}
const emptyLocal = (): LocalState => ({ convos: [], blocked: [], reports: [] });

function loadLocal(key: string): LocalState {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...emptyLocal(), ...(JSON.parse(raw) as LocalState) } : emptyLocal();
  } catch {
    return emptyLocal();
  }
}

/* --------------------------------------- the context --------------------------------------- */

interface Messaging {
  /** False in the offline demo, where conversations are kept in this browser. */
  online: boolean;
  /** Conversations with at least one message, newest first. */
  conversations: Conversation[];
  unreadTotal: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  conversation: (id: string) => Conversation | undefined;
  /** Finds or starts the conversation with a person; resolves to its id, or an error. */
  start: (other: Person, itemId?: string) => Promise<{ id: string } | { error: string }>;
  /** Resolves to an error message, or null when sent. */
  send: (conversationId: string, body: string) => Promise<string | null>;
  /** Loads a conversation's messages (and marks it read). */
  loadThread: (conversationId: string) => Promise<Message[]>;
  /** Messages already loaded for a conversation. */
  thread: (conversationId: string) => Message[] | undefined;
  setBlocked: (other: Person, blocked: boolean) => Promise<string | null>;
  report: (
    other: Person,
    conversationId: string | null,
    reason: string,
    details: string,
  ) => Promise<string | null>;
  isBlocked: (other: Person) => boolean;
}

const Ctx = createContext<Messaging | null>(null);

export function MessagingProvider({
  ns,
  account,
  children,
}: {
  ns: string;
  account: Account | null;
  children: ReactNode;
}) {
  const online = ns !== "local";
  const signedIn = account !== null;
  const key = `ootded:messages:${ns}`;

  // Offline: everything lives in this browser.
  const [local, setLocal] = useState<LocalState>(() => (online ? emptyLocal() : loadLocal(key)));
  useEffect(() => {
    if (online) return;
    try {
      localStorage.setItem(key, JSON.stringify(local));
    } catch {
      /* storage full: keep the messages in memory */
    }
  }, [online, key, local]);

  // Online: the database is the source of truth; this is the last copy loaded.
  const [remote, setRemote] = useState<Conversation[]>([]);
  const [threads, setThreads] = useState<Record<string, Message[]>>({});
  const [loading, setLoading] = useState(online && signedIn);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!online || !signedIn) return;
    try {
      const rows = await api.fetchConversations();
      if (!alive.current) return;
      setRemote(rows.map(toConversation));
      setError(null);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [online, signedIn]);

  useEffect(() => {
    if (!online || !signedIn) return;
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [online, signedIn, refresh]);

  // Offline demo sellers reply after a short pause, like a person typing.
  const replyTimers = useRef<number[]>([]);
  const readMarks = useRef<Record<string, number>>({});
  useEffect(() => () => replyTimers.current.forEach((t) => window.clearTimeout(t)), []);

  const all: Conversation[] = useMemo(() => {
    if (online) return remote;
    return local.convos
      .map((c) => {
        const last = c.messages[c.messages.length - 1];
        return {
          id: c.id,
          other: c.other,
          item: c.item,
          createdAt: c.createdAt,
          lastAt: last?.at ?? c.createdAt,
          lastBody: last?.body ?? null,
          lastMine: !!last?.mine,
          unread: c.messages.filter((m) => !m.mine && m.at > c.readAt).length,
          blockedByMe: local.blocked.includes(c.other.username),
          blockedMe: false,
        };
      })
      .sort((a, b) => b.lastAt - a.lastAt);
  }, [online, remote, local]);

  const conversations = useMemo(() => all.filter((c) => c.lastBody !== null), [all]);
  const unreadTotal = conversations.reduce((n, c) => n + (c.blockedByMe ? 0 : c.unread), 0);

  const value: Messaging = {
    online,
    conversations,
    unreadTotal,
    loading,
    error,
    refresh,
    conversation: (id) => all.find((c) => c.id === id),

    start: async (other, itemId) => {
      if (!signedIn) return { error: "Log in to message sellers." };
      if (account && other.username === account.username)
        return { error: "This is your own listing." };
      if (online) {
        if (!other.id) return { error: "This seller can’t receive messages yet." };
        try {
          const id = await api.startConversation(other.id, itemId);
          await refresh();
          return { id };
        } catch (e) {
          return { error: (e as Error).message };
        }
      }
      if (local.blocked.includes(other.username))
        return { error: "You blocked this user. Unblock them to send messages." };
      const existing = local.convos.find(
        (c) => c.other.username === other.username && (c.item?.id ?? null) === (itemId ?? null),
      );
      if (existing) return { id: existing.id };
      const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const now = Date.now();
      setLocal((s) => ({
        ...s,
        convos: [
          {
            id,
            other,
            item: itemId ? previewOf(itemId) : null,
            createdAt: now,
            readAt: now,
            messages: [],
          },
          ...s.convos,
        ],
      }));
      return { id };
    },

    send: async (conversationId, raw) => {
      const body = raw.trim();
      if (!body) return "Write a message first.";
      if (body.length > MESSAGE_MAX) return "Messages can be up to 1,000 characters.";
      if (online) {
        const temp: Message = {
          id: `tmp${Date.now()}`,
          mine: true,
          body,
          at: Date.now(),
          pending: true,
        };
        setThreads((t) => ({ ...t, [conversationId]: [...(t[conversationId] ?? []), temp] }));
        try {
          await api.sendMessage(conversationId, body);
          await Promise.all([value.loadThread(conversationId), refresh()]);
          return null;
        } catch (e) {
          setThreads((t) => ({
            ...t,
            [conversationId]: (t[conversationId] ?? []).filter((m) => m.id !== temp.id),
          }));
          return (e as Error).message;
        }
      }
      const convo = local.convos.find((c) => c.id === conversationId);
      if (!convo) return "This conversation doesn’t exist.";
      if (local.blocked.includes(convo.other.username))
        return "You blocked this user. Unblock them to send messages.";
      const now = Date.now();
      const add = (m: Message, read = false) =>
        setLocal((s) => ({
          ...s,
          convos: s.convos.map((c) =>
            c.id === conversationId
              ? { ...c, messages: [...c.messages, m], readAt: read ? m.at : c.readAt }
              : c,
          ),
        }));
      add({ id: `m${now}`, mine: true, body, at: now }, true);
      if (convo.other.isDemo) {
        const status = convo.item ? previewOf(convo.item.id)?.status : undefined;
        const reply = demoReply(body, status, convo.other.location);
        replyTimers.current.push(
          window.setTimeout(
            () => add({ id: `m${Date.now()}r`, mine: false, body: reply, at: Date.now() }),
            1500,
          ),
        );
      }
      return null;
    },

    loadThread: async (conversationId) => {
      if (!online) {
        const convo = local.convos.find((c) => c.id === conversationId);
        if (convo && convo.messages.some((m) => !m.mine && m.at > convo.readAt))
          setLocal((s) => ({
            ...s,
            convos: s.convos.map((c) =>
              c.id === conversationId ? { ...c, readAt: Date.now() } : c,
            ),
          }));
        return convo?.messages ?? [];
      }
      const rows = await api.fetchMessages(conversationId);
      const list = rows.map((r) => ({
        id: r.id,
        mine: r.sender_id === account?.profileId,
        body: r.body,
        at: Date.parse(r.created_at),
      }));
      if (!alive.current) return list;
      setThreads((t) => ({ ...t, [conversationId]: list }));
      // Mark read when the other person has written something since the last time we did.
      const latest = Math.max(0, ...list.filter((m) => !m.mine).map((m) => m.at));
      if (latest > (readMarks.current[conversationId] ?? 0)) {
        readMarks.current[conversationId] = latest;
        await api.markRead(conversationId).catch(() => undefined);
        if (alive.current)
          setRemote((r) => r.map((c) => (c.id === conversationId ? { ...c, unread: 0 } : c)));
      }
      return list;
    },

    thread: (conversationId) =>
      online
        ? threads[conversationId]
        : local.convos.find((c) => c.id === conversationId)?.messages,

    setBlocked: async (other, blocked) => {
      if (online) {
        try {
          if (blocked) await api.blockUser(other.id);
          else await api.unblockUser(other.id);
          await refresh();
          return null;
        } catch (e) {
          return (e as Error).message;
        }
      }
      setLocal((s) => ({
        ...s,
        blocked: blocked
          ? [...new Set([...s.blocked, other.username])]
          : s.blocked.filter((u) => u !== other.username),
      }));
      return null;
    },

    report: async (other, conversationId, reason, details) => {
      if (online) {
        try {
          await api.reportUser(other.id, conversationId, reason, details.trim().slice(0, 500));
          return null;
        } catch (e) {
          return (e as Error).message;
        }
      }
      setLocal((s) => ({
        ...s,
        reports: [
          ...s.reports,
          {
            username: other.username,
            reason,
            details: details.trim().slice(0, 500),
            at: Date.now(),
          },
        ],
      }));
      return null;
    },

    isBlocked: (other) =>
      online
        ? all.some((c) => c.other.id === other.id && c.blockedByMe)
        : local.blocked.includes(other.username),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMessaging() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useMessaging must be used inside MessagingProvider");
  return ctx;
}

/**
 * Opens the chat with a person (about one of their pieces, if given). Guests are asked to log in.
 * Resolves to an error message, or null once the chat has opened.
 */
export function useStartChat() {
  const m = useMessaging();
  const { status } = useAuth();
  return async (other: Person, itemId?: string): Promise<string | null> => {
    if (status !== "signedIn") {
      requestSignIn("message");
      return null;
    }
    const r = await m.start(other, itemId);
    if ("error" in r) return r.error;
    window.location.hash = `#/messages/${r.id}`;
    return null;
  };
}

/** Keeps a conversation's messages loaded (polling online) while a chat is open. */
export function useThread(conversationId: string) {
  const m = useMessaging();
  const [error, setError] = useState<string | null>(null);
  const load = useRef(m.loadThread);
  load.current = m.loadThread;
  const messages = m.thread(conversationId);
  const lastCount = messages?.length ?? 0;

  useEffect(() => {
    let cancelled = false;
    const run = () =>
      load
        .current(conversationId)
        .then(() => !cancelled && setError(null))
        .catch((e: Error) => !cancelled && setError(e.message));
    void run();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void run();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [conversationId]);

  // Offline, replies arrive in local state: mark them read while the chat is open.
  const offline = !m.online;
  useEffect(() => {
    if (offline) void load.current(conversationId);
  }, [offline, conversationId, lastCount]);

  return { messages, error };
}

/** "2:14 PM", "Yesterday", "Mon", or "Mar 3". */
export function shortTime(at: number, now = Date.now()) {
  const d = new Date(at);
  const today = new Date(now);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (at >= startOfToday) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (at >= startOfToday - 86400000) return "Yesterday";
  if (at >= startOfToday - 6 * 86400000) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
