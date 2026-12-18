import { useState, type FormEvent, type InputHTMLAttributes } from "react";
import { PASSWORD_MIN, USERNAME_RE, pendingGate, useAuth, type Gate } from "../auth";
import { Header } from "../components/ui";
import "../auth.css";

const GATE_COPY: Record<Gate, { title: string; body: string }> = {
  sell: {
    title: "Log in to sell",
    body: "Create an account or log in to turn your outfit photos into listings.",
  },
  saved: {
    title: "Log in to see your saves",
    body: "Your saved looks, pieces and moodboards are kept in your account.",
  },
  profile: {
    title: "Log in to your profile",
    body: "Manage your profile, listings and location from your account.",
  },
  save: {
    title: "Log in to save",
    body: "Create an account or log in to save looks and pieces you love.",
  },
  like: {
    title: "Log in to like",
    body: "Create an account or log in to like looks and see what the community loves.",
  },
  message: {
    title: "Log in to message the seller",
    body: "Create an account or log in to ask about a piece and arrange pickup or shipping with the seller.",
  },
  messages: {
    title: "Log in to see your messages",
    body: "Your private conversations with buyers and sellers are kept in your account.",
  },
  comment: {
    title: "Log in to comment",
    body: "Create an account or log in to ask sellers questions and join the conversation.",
  },
};

type Mode = "login" | "signup";

/** Optional shared demo account (Netlify / .env.local settings), for instructors. */
const DEMO =
  import.meta.env.VITE_DEMO_EMAIL && import.meta.env.VITE_DEMO_PASSWORD
    ? { email: import.meta.env.VITE_DEMO_EMAIL, password: import.meta.env.VITE_DEMO_PASSWORD }
    : null;
type Field = "email" | "password" | "username" | "displayName";

function validate(mode: Mode, v: Record<Field, string>) {
  const e: Partial<Record<Field, string>> = {};
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!v.password) e.password = "Enter your password.";
  else if (mode === "signup" && v.password.length < PASSWORD_MIN)
    e.password = `Use at least ${PASSWORD_MIN} characters.`;
  if (mode === "signup") {
    if (!USERNAME_RE.test(v.username))
      e.username = "Use 3–30 lowercase letters, numbers, dots or underscores.";
    if (v.displayName.trim().length > 30) e.displayName = "Use 30 characters or fewer.";
  }
  return e;
}

/**
 * Log-in / sign-up screen. Shown on #/login and #/signup, and in place of any screen a guest
 * opens that needs an account (then `gate` explains why, and the screen appears once they log in).
 */
export function AuthScreen({ initialMode = "login", gate }: { initialMode?: Mode; gate?: Gate }) {
  const { mode: authMode, signIn, signUp, resendConfirmation, notice, clearNotice } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [values, setValues] = useState<Record<Field, string>>({
    email: "",
    password: "",
    username: "",
    displayName: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  /** Set after sign-up when the email address must be confirmed first. */
  const [confirmFor, setConfirmFor] = useState<string | null>(null);
  /** Log-in failed because the email isn't confirmed yet: offer to resend the link. */
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resend, setResend] = useState<{ busy: boolean; ok?: boolean; text?: string }>({
    busy: false,
  });
  const why = GATE_COPY[gate ?? pendingGate() ?? "profile"];
  const showWhy = !!gate || !!pendingGate();
  const signup = mode === "signup";

  const set = (k: Field, v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function sendAgain(email: string) {
    setResend({ busy: true });
    const error = await resendConfirmation(email);
    setResend(
      error
        ? { busy: false, ok: false, text: error }
        : { busy: false, ok: true, text: `We sent a new confirmation link to ${email}.` },
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setUnconfirmed(false);
    setResend({ busy: false });
    clearNotice();
    const found = validate(mode, values);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`auth-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    if (signup) {
      const result = await signUp({
        email: values.email,
        password: values.password,
        username: values.username,
        displayName: values.displayName,
      });
      setBusy(false);
      if (result.status === "error") setFormError(result.message);
      if (result.status === "confirm") setConfirmFor(result.email);
    } else {
      const failure = await signIn(values.email, values.password);
      setBusy(false);
      if (failure) {
        setFormError(failure.message);
        setUnconfirmed(!!failure.unconfirmed);
      }
    }
    // On success the auth state changes and the app moves on by itself.
  }

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
    setFormError(null);
    setUnconfirmed(false);
    setConfirmFor(null);
    setResend({ busy: false });
  }

  const resendStatus = resend.text && (
    <div className={`notice ${resend.ok ? "" : "error"}`} role={resend.ok ? "status" : "alert"}>
      <strong>{resend.ok ? "Email sent" : "Couldn’t send the email"}</strong>
      <p>{resend.text}</p>
    </div>
  );

  if (confirmFor)
    return (
      <>
        <Header title="Confirm your email" />
        <main className="detail narrow auth-page">
          <h1 className="page-title">Check your inbox</h1>
          <div className="notice auth-confirm" role="status">
            <strong>Confirm your email to finish signing up</strong>
            <p>
              We sent a confirmation link to <b>{confirmFor}</b>. Open it on this device to log in
              automatically. If you open it somewhere else, come back here and log in.
            </p>
          </div>
          <p className="field-hint auth-confirm-hint">
            No email after a few minutes? Check your spam folder, or send it again. If you already
            had an account with this address, log in instead.
          </p>
          {resendStatus}
          <div className="form">
            <button
              type="button"
              className="btn btn-outline"
              disabled={resend.busy}
              onClick={() => void sendAgain(confirmFor)}
            >
              {resend.busy ? "Sending…" : "Resend email"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                switchMode("login");
                setValues((v) => ({ ...v, email: confirmFor, password: "" }));
              }}
            >
              Back to log in
            </button>
          </div>
        </main>
      </>
    );

  const field = (
    k: Field,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement>,
    hint?: string,
  ) => (
    <div className="field">
      <label className="field-label" htmlFor={`auth-${k}`}>
        {label}
      </label>
      <input
        id={`auth-${k}`}
        name={k}
        value={values[k]}
        onChange={(e) => set(k, e.target.value)}
        aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? `auth-${k}-error` : hint ? `auth-${k}-hint` : undefined}
        disabled={busy}
        {...props}
      />
      {errors[k] ? (
        <span className="field-error" id={`auth-${k}-error`}>
          {errors[k]}
        </span>
      ) : (
        hint && (
          <span className="field-hint" id={`auth-${k}-hint`}>
            {hint}
          </span>
        )
      )}
    </div>
  );

  return (
    <>
      <Header title={signup ? "Create account" : "Log in"} />
      <main className="detail narrow auth-page">
        <h1 className="page-title">{signup ? "Join OOTDed" : "Welcome back"}</h1>
        {showWhy && (
          <div className="notice auth-why">
            <strong>{why.title}</strong>
            <p>{why.body}</p>
          </div>
        )}

        {authMode === "local" ? (
          <div className="notice">
            <strong>Accounts need a Supabase connection</strong>
            <p>
              This copy of OOTDed runs on its offline demo data, where you are always signed in as
              the demo closet. Add Supabase settings to .env.local to use real accounts.
            </p>
          </div>
        ) : (
          <form className="form auth-form" noValidate onSubmit={submit}>
            {notice && !formError && (
              <div
                className={`notice ${notice.tone === "error" ? "error" : ""}`}
                role={notice.tone === "error" ? "alert" : "status"}
              >
                <strong>{notice.title}</strong>
                <p>{notice.body}</p>
              </div>
            )}
            {formError && (
              <div className="notice error" role="alert">
                <strong>{signup ? "Couldn’t create your account" : "Couldn’t log you in"}</strong>
                <p>{formError}</p>
                {unconfirmed && (
                  <button
                    type="button"
                    className="text-btn left"
                    disabled={resend.busy || !values.email}
                    onClick={() => void sendAgain(values.email)}
                  >
                    {resend.busy ? "Sending…" : "Resend confirmation email"}
                  </button>
                )}
              </div>
            )}
            {unconfirmed && resendStatus}
            {signup &&
              field(
                "username",
                "Username",
                {
                  autoComplete: "username",
                  autoCapitalize: "none",
                  spellCheck: false,
                  maxLength: 30,
                  onChange: (e) => set("username", e.target.value.toLowerCase().replace(/\s/g, "")),
                },
                "Shown on your listings as @username. It can’t be changed later.",
              )}
            {signup &&
              field("displayName", "Display name (optional)", {
                autoComplete: "name",
                maxLength: 30,
              })}
            {field("email", "Email", {
              type: "email",
              autoComplete: "email",
              autoCapitalize: "none",
              inputMode: "email",
            })}
            <div className="auth-password">
              {field(
                "password",
                "Password",
                {
                  type: showPassword ? "text" : "password",
                  autoComplete: signup ? "new-password" : "current-password",
                },
                signup ? `At least ${PASSWORD_MIN} characters.` : undefined,
              )}
              <button
                type="button"
                className="text-btn auth-show"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy
                ? signup
                  ? "Creating account…"
                  : "Logging in…"
                : signup
                  ? "Create account"
                  : "Log in"}
            </button>
          </form>
        )}

        {authMode === "supabase" && !signup && DEMO && (
          <div className="auth-demo">
            <span className="field-hint">Just looking around?</span>
            <button
              type="button"
              className="btn btn-outline"
              disabled={busy}
              onClick={async () => {
                setFormError(null);
                setBusy(true);
                const failure = await signIn(DEMO.email, DEMO.password);
                setBusy(false);
                if (failure) setFormError(`The demo account couldn’t log in. ${failure.message}`);
              }}
            >
              Explore with the demo account
            </button>
          </div>
        )}

        {authMode === "supabase" && (
          <p className="auth-switch">
            {signup ? "Already have an account?" : "New to OOTDed?"}{" "}
            <button
              type="button"
              className="text-btn"
              onClick={() => switchMode(signup ? "login" : "signup")}
            >
              {signup ? "Log in" : "Create an account"}
            </button>
          </p>
        )}
      </main>
    </>
  );
}
