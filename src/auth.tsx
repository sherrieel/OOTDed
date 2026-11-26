import type { AuthError, Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { fetchAccount, saveAccount, type Account, type ProfileEdits } from "./api/profile";
import { BootError, BootSplash } from "./components/Boot";
import { supabase } from "./lib/supabase";

/**
 * Accounts.
 *  - "supabase" mode: real sign-up, log-in and log-out with Supabase Auth. Sessions persist in the
 *    browser and refresh automatically.
 *  - "local" mode (no Supabase settings, e.g. offline development and the bundled tests): a single
 *    demo account that is always signed in, with its profile kept in this browser.
 */
export type AuthMode = "supabase" | "local";
export type AuthStatus = "loading" | "signedIn" | "signedOut";

/** Why a guest is being asked to log in. */
export type Gate = "sell" | "saved" | "profile" | "save";

export interface SignUpInput {
  email: string;
  password: string;
  username: string;
  displayName: string;
}

interface Auth {
  mode: AuthMode;
  status: AuthStatus;
  account: Account | null;
  /** Each resolves to an error message for the person, or null on success. */
  signUp: (input: SignUpInput) => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  saveProfile: (edits: ProfileEdits) => Promise<string | null>;
}

const Ctx = createContext<Auth | null>(null);

export const USERNAME_RE = /^[a-z0-9._]{3,30}$/;
export const PASSWORD_MIN = 8;
const NETWORK = "Can’t reach OOTDed right now. Check your connection and try again.";

/** Turns Supabase Auth errors into messages a shopper can act on. */
export function authErrorMessage(error: AuthError | Error): string {
  const code = "code" in error ? (error.code as string | undefined) : undefined;
  const msg = error.message ?? "";
  switch (code) {
    case "invalid_credentials":
      return "Email or password is incorrect.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Log in instead.";
    case "weak_password":
      return `Choose a stronger password: at least ${PASSWORD_MIN} characters.`;
    case "email_address_invalid":
      return "Enter a valid email address.";
    case "email_not_confirmed":
      return "Confirm your email address first, using the link we sent you.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Please wait a minute and try again.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "New accounts can’t be created right now.";
  }
  if (/database error saving new user/i.test(msg))
    return "We couldn’t create your profile. That username may have just been taken. Try another.";
  if (error.name === "AuthRetryableFetchError" || /failed to fetch|network/i.test(msg))
    return NETWORK;
  return msg ? `Something went wrong: ${msg}` : "Something went wrong. Please try again.";
}

/* ---------------------------------- local (offline) mode ---------------------------------- */

const LOCAL_KEY = "ootded:local-account";
function loadLocalAccount(): Account {
  const base: Account = {
    userId: "local",
    email: "",
    profileId: "local",
    username: "your.closet",
    displayName: "Your Closet",
    bio: "Rewearing is the new wearing. Everything here is lightly worn and honestly described.",
    shipFrom: { city: "", state: "", zip: "" },
  };
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "null");
    if (saved) return { ...base, ...saved };
    // Profiles from before accounts existed lived inside the main store.
    const legacy = JSON.parse(localStorage.getItem("ootded:v1") ?? "{}").profile;
    if (legacy)
      return {
        ...base,
        displayName: legacy.displayName ?? base.displayName,
        bio: legacy.bio ?? base.bio,
        shipFrom: legacy.shipFrom ?? base.shipFrom,
      };
  } catch {
    /* ignore corrupt storage */
  }
  return base;
}

function LocalAuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account>(loadLocalAccount);
  const unavailable = async () => "Accounts need a Supabase connection.";
  const value: Auth = {
    mode: "local",
    status: "signedIn",
    account,
    signUp: unavailable,
    signIn: unavailable,
    signOut: async () => {},
    saveProfile: async (edits) => {
      const next = { ...account, ...edits };
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      } catch {
        return "This browser’s storage is full or unavailable.";
      }
      setAccount(next);
      return null;
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ------------------------------------- Supabase mode -------------------------------------- */

function SupabaseAuthProvider({ children }: { children: ReactNode }) {
  const client = supabase!;
  // undefined = still restoring the saved session.
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [account, setAccount] = useState<Account | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    client.auth.getSession().then(({ data }) => setSession(data.session));
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock the client.
    const { data } = client.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [client]);

  const userId = session?.user.id;
  const email = session?.user.email ?? "";
  useEffect(() => {
    setLoadError(null);
    if (!userId) {
      setAccount(null);
      return;
    }
    let live = true;
    fetchAccount(userId, email)
      .then((a) => {
        if (!live) return;
        if (a) setAccount(a);
        else setLoadError("Your account has no OOTDed profile. Please contact support.");
      })
      .catch((e: Error) => live && setLoadError(e.message));
    return () => {
      live = false;
    };
  }, [userId, email, attempt]);

  const status: AuthStatus =
    session === undefined || (userId && account?.userId !== userId && !loadError)
      ? "loading"
      : userId && account
        ? "signedIn"
        : "signedOut";

  const value: Auth = {
    mode: "supabase",
    status,
    account: status === "signedIn" ? account : null,
    async signUp({ email, password, username, displayName }) {
      try {
        const { data: free, error: rpcError } = await client.rpc("username_available", {
          candidate: username,
        });
        if (rpcError) return authErrorMessage(rpcError as unknown as Error);
        if (!free) return "That username is taken. Try another.";
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username, display_name: displayName.trim() || username } },
        });
        if (error) return authErrorMessage(error);
        if (!data.session)
          return "Check your inbox: confirm your email address, then log in. (Email confirmation is turned on for this project.)";
        return null;
      } catch (e) {
        return authErrorMessage(e as Error);
      }
    },
    async signIn(email, password) {
      try {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        return error ? authErrorMessage(error) : null;
      } catch (e) {
        return authErrorMessage(e as Error);
      }
    },
    async signOut() {
      // "local" always clears this browser's session, even when offline.
      await client.auth.signOut({ scope: "local" });
    },
    async saveProfile(edits) {
      if (!account) return "Log in to save your profile.";
      const error = await saveAccount(account, edits);
      if (!error) setAccount({ ...account, ...edits });
      return error;
    },
  };

  if (status === "loading") return <BootSplash />;
  if (loadError && userId)
    return (
      <BootError
        message={loadError}
        onRetry={() => setAttempt((n) => n + 1)}
        onSignOut={() => void value.signOut()}
      />
    );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return supabase ? (
    <SupabaseAuthProvider>{children}</SupabaseAuthProvider>
  ) : (
    <LocalAuthProvider>{children}</LocalAuthProvider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("AuthProvider missing");
  return c;
}

/* --------------------------------- asking guests to log in --------------------------------- */

const RETURN_KEY = "ootded:returnTo";
const GATE_KEY = "ootded:gate";

/** Sends a guest to the log-in screen, remembering where to come back to. */
export function requestSignIn(gate: Gate) {
  try {
    sessionStorage.setItem(RETURN_KEY, window.location.hash || "#/");
    sessionStorage.setItem(GATE_KEY, gate);
  } catch {
    /* storage unavailable: they'll land on their profile instead */
  }
  window.location.hash = "#/login";
}

export function pendingGate(): Gate | undefined {
  try {
    return (sessionStorage.getItem(GATE_KEY) as Gate | null) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Where to go after logging in from the log-in screen. */
export function takeReturnTo() {
  try {
    const to = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    sessionStorage.removeItem(GATE_KEY);
    if (to && !/^#\/(login|signup)/.test(to)) return to;
  } catch {
    /* ignore */
  }
  return "#/profile";
}
