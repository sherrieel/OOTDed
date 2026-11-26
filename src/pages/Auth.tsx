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
    body: "Manage your profile, listings and sales from your account.",
  },
  save: {
    title: "Log in to save",
    body: "Create an account or log in to save looks and pieces you love.",
  },
};

type Mode = "login" | "signup";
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
  const { mode: authMode, signIn, signUp } = useAuth();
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
  const why = GATE_COPY[gate ?? pendingGate() ?? "profile"];
  const showWhy = !!gate || !!pendingGate();
  const signup = mode === "signup";

  const set = (k: Field, v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const found = validate(mode, values);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`auth-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    const error = signup
      ? await signUp({
          email: values.email,
          password: values.password,
          username: values.username,
          displayName: values.displayName,
        })
      : await signIn(values.email, values.password);
    setBusy(false);
    if (error) setFormError(error);
    // On success the auth state changes and the app moves on by itself.
  }

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
    setFormError(null);
  }

  const field = (
    k: Field,
    label: string,
    props: InputHTMLAttributes<HTMLInputElement>,
    hint?: string,
  ) => (
    <label className="field">
      <span className="field-label">{label}</span>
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
    </label>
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
            {formError && (
              <div className="notice error" role="alert">
                <strong>{signup ? "Couldn’t create your account" : "Couldn’t log you in"}</strong>
                <p>{formError}</p>
              </div>
            )}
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
