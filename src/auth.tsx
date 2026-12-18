import type { AuthError, Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  fetchAccount,
  saveAccount,
  saveAvatar,
  saveStylePrefs,
  type Account,
  type ProfileEdits,
} from "./api/profile";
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
export type Gate =
  | "sell"
  | "saved"
  | "profile"
  | "save"
  | "like"
  | "comment"
  | "message"
  | "messages";

/** Result of a sign-up: an error, a request to confirm the email address, or signed in. */
export type SignUpResult =
  | { status: "error"; message: string }
  | { status: "confirm"; email: string }
  | { status: "signedIn" };

/** A failed log-in; `unconfirmed` means the email address still needs confirming. */
export interface SignInFailure {
  message: string;
  unconfirmed?: boolean;
}

/** A message about a confirmation link the person just opened. */
export interface AuthNotice {
  tone: "info" | "error";
  title: string;
  body: string;
}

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
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  /** Resolves to null on success. */
  signIn: (email: string, password: string) => Promise<SignInFailure | null>;
  /** Sends the confirmation email again. Resolves to an error message, or null when sent. */
  resendConfirmation: (email: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Resolves to an error message, or null on success. */
  saveProfile: (edits: ProfileEdits) => Promise<string | null>;
  /** Uploads (data URL) or removes (null) the profile photo. Resolves to an error message, or null. */
  saveAvatar: (photo: string | null) => Promise<string | null>;
  /** Saves the styles the person likes. Resolves to an error message, or null. */
  saveStylePrefs: (prefs: string[]) => Promise<string | null>;
  /** Set after opening a confirmation link that couldn't log the person in. */
  notice: AuthNotice | null;
  clearNotice: () => void;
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
      return "Too many attempts. Please wait a minute and try again.";
    case "over_email_send_rate_limit":
      return "We’ve sent too many emails recently. Please wait a while (up to an hour) and try again.";
    case "email_address_not_authorized":
      return "We can’t send a confirmation email to this address yet. This demo only emails approved addresses; ask the OOTDed team to add yours, or use another email.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "New accounts can’t be created right now.";
  }
  if (/error sending (confirmation|magic link)/i.test(msg))
    return "We couldn’t send the confirmation email. Please try again later.";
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
    stylePrefs: [],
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
  const unavailable = "Accounts need a Supabase connection.";
  const value: Auth = {
    mode: "local",
    status: "signedIn",
    account,
    signUp: async () => ({ status: "error", message: unavailable }),
    signIn: async () => ({ message: unavailable }),
    resendConfirmation: async () => unavailable,
    signOut: async () => {},
    // Offline, the photo is kept by the store in this browser.
    saveAvatar: async () => null,
    saveStylePrefs: async (stylePrefs) => {
      const next = { ...account, stylePrefs };
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      } catch {
        return "This browser’s storage is full or unavailable.";
      }
      setAccount(next);
      return null;
    },
    notice: null,
    clearNotice: () => {},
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

/** Where confirmation emails send people back to: this app's own address. */
export const authRedirectUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`;

interface AuthRedirect {
  code?: string;
  errorCode?: string;
  errorDescription?: string;
}
const AUTH_PARAMS = ["code", "sb_flow_id", "error", "error_code", "error_description"];

/** Reads ?code=... (or an error) that Supabase adds when a confirmation link sends someone back. */
function readAuthRedirect(): AuthRedirect | null {
  const q = new URLSearchParams(window.location.search);
  // Errors can also arrive in the fragment (#error=...), which is not an app route.
  const h = /^#error/.test(window.location.hash)
    ? new URLSearchParams(window.location.hash.slice(1))
    : new URLSearchParams();
  const code = q.get("code") ?? undefined;
  const errorCode = q.get("error_code") ?? h.get("error_code") ?? q.get("error") ?? h.get("error");
  const errorDescription = q.get("error_description") ?? h.get("error_description");
  if (!code && !errorCode) return null;
  return {
    code,
    errorCode: errorCode ?? undefined,
    errorDescription: errorDescription ?? undefined,
  };
}

/** Removes the auth parameters from the address bar and opens the given screen. */
function leaveAuthRedirect(route: string) {
  const url = new URL(window.location.href);
  AUTH_PARAMS.forEach((p) => url.searchParams.delete(p));
  url.hash = route;
  window.history.replaceState(null, "", url.toString());
}

const LINK_USED_ELSEWHERE: AuthNotice = {
  tone: "info",
  title: "Log in to continue",
  body: "If you opened the confirmation link on a different device or browser, your email is now confirmed: log in here with your email and password.",
};
const linkError = (r: AuthRedirect): AuthNotice =>
  r.errorCode === "otp_expired"
    ? {
        tone: "error",
        title: "That link has expired",
        body: "Confirmation links work once and expire after a while. Log in with your email and password to get a new one.",
      }
    : {
        tone: "error",
        title: "That link didn’t work",
        body:
          r.errorDescription?.replace(/\+/g, " ") ??
          "Log in with your email and password to get a new one.",
      };

// Confirmation codes work once; React's development double-render must not spend it twice.
let redirectHandled = false;

function SupabaseAuthProvider({ children }: { children: ReactNode }) {
  const client = supabase!;
  // undefined = still restoring the saved session.
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [account, setAccount] = useState<Account | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<AuthNotice | null>(null);
  const [redirecting, setRedirecting] = useState(() => !redirectHandled && !!readAuthRedirect());

  useEffect(() => {
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock the client.
    const { data } = client.auth.onAuthStateChange((_event, s) => setSession(s));
    (async () => {
      const redirect = redirectHandled ? null : readAuthRedirect();
      if (redirect) {
        redirectHandled = true;
        if (redirect.code) {
          // Must run before the URL is cleaned: the client reads its flow id from it.
          const { error } = await client.auth.exchangeCodeForSession(redirect.code);
          if (error) {
            setNotice(LINK_USED_ELSEWHERE);
            leaveAuthRedirect("#/login");
          } else {
            leaveAuthRedirect("#/profile");
          }
        } else {
          setNotice(linkError(redirect));
          leaveAuthRedirect("#/login");
        }
        setRedirecting(false);
      }
      const { data: current } = await client.auth.getSession();
      setSession(current.session);
    })();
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
    redirecting || session === undefined || (userId && account?.userId !== userId && !loadError)
      ? "loading"
      : userId && account
        ? "signedIn"
        : "signedOut";

  const value: Auth = {
    mode: "supabase",
    status,
    account: status === "signedIn" ? account : null,
    async signUp({ email, password, username, displayName }) {
      const fail = (message: string): SignUpResult => ({ status: "error", message });
      try {
        const { data: free, error: rpcError } = await client.rpc("username_available", {
          candidate: username,
        });
        if (rpcError) return fail(authErrorMessage(rpcError as unknown as Error));
        if (!free) return fail("That username is taken. Try another.");
        const { data, error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { username, display_name: displayName.trim() || username },
            emailRedirectTo: authRedirectUrl(),
          },
        });
        if (error) return fail(authErrorMessage(error));
        if (data.session) return { status: "signedIn" };
        // With email confirmation on, Supabase answers an already-registered address with a
        // placeholder user that has no identities (so it doesn't reveal who has an account).
        if (data.user && data.user.identities?.length === 0)
          return fail("An account with this email already exists. Log in instead.");
        return { status: "confirm", email: email.trim() };
      } catch (e) {
        return fail(authErrorMessage(e as Error));
      }
    },
    async signIn(email, password) {
      try {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (!error) return null;
        return {
          message: authErrorMessage(error),
          unconfirmed: error.code === "email_not_confirmed",
        };
      } catch (e) {
        return { message: authErrorMessage(e as Error) };
      }
    },
    async resendConfirmation(email) {
      try {
        const { error } = await client.auth.resend({
          type: "signup",
          email: email.trim(),
          options: { emailRedirectTo: authRedirectUrl() },
        });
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
    async saveAvatar(photo) {
      if (!account) return "Log in to change your photo.";
      try {
        const avatarUrl = await saveAvatar(account, photo);
        setAccount({ ...account, avatarUrl });
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    },
    async saveStylePrefs(prefs) {
      if (!account) return "Log in to save your styles.";
      const error = await saveStylePrefs(account, prefs);
      if (!error) setAccount({ ...account, stylePrefs: prefs });
      return error;
    },
    notice,
    clearNotice: () => setNotice(null),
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
