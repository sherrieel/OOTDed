import { useEffect, useRef, useState, type FormEvent } from "react";
import { BIO_MAX, DISPLAY_NAME_MAX, validateProfile, type ProfileEdits } from "../api/profile";
import { useAuth } from "../auth";
import { catalogSource, statusLabel, type Status } from "../data";
import { radiusLabel } from "../location";
import { styles as styleOptions } from "../search";
import { Header, Icon, ItemRow } from "../components/ui";
import { LocationSheet } from "../components/LocationSheet";
import { fileToAvatar } from "../sell";
import { storageKeys, useStore } from "../store";
import { OutfitCard } from "./Discover";
import { ConversationList } from "./Messages";
import { useMessaging } from "../messaging";
import "../profile.css";

const SECTIONS = [
  ["looks", "My Looks"],
  ["listings", "Active"],
  ["pending", "Pending"],
  ["sold", "Sold"],
  ["saved", "Saved"],
  ["messages", "Messages"],
  ["settings", "Settings"],
] as const;
type SectionId = (typeof SECTIONS)[number][0];

export function Avatar({ size = 72 }: { size?: number }) {
  const { profile } = useStore();
  return profile.photo ? (
    <img
      className="avatar-photo"
      src={profile.photo}
      alt="Your profile"
      style={{ width: size, height: size }}
    />
  ) : (
    <span className="avatar big" aria-hidden style={{ width: size, height: size }}>
      {profile.displayName.trim()[0]?.toUpperCase() ?? "Y"}
    </span>
  );
}

function Settings() {
  const { profile, setPhoto } = useStore();
  const { mode, account, saveProfile, saveAvatar, signOut } = useAuth();
  const [photoError, setPhotoError] = useState<string | null>(null);
  async function changePhoto(next: string | undefined) {
    setPhotoError(null);
    if (mode === "local") return setPhoto(next);
    const error = await saveAvatar(next ?? null);
    if (error) setPhotoError(error);
  }
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<ProfileEdits>(() => ({
    displayName: profile.displayName,
    bio: profile.bio,
    shipFrom: { ...profile.shipFrom },
  }));
  const [errors, setErrors] = useState<ReturnType<typeof validateProfile>>({});
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty =
    form.displayName !== profile.displayName ||
    form.bio !== profile.bio ||
    JSON.stringify(form.shipFrom) !== JSON.stringify(profile.shipFrom);

  const edit = (patch: Partial<ProfileEdits>) => {
    setForm((f) => ({ ...f, ...patch }));
    setResult(null);
  };
  const editShip = (patch: Partial<ProfileEdits["shipFrom"]>) =>
    edit({ shipFrom: { ...form.shipFrom, ...patch } });

  async function save(e: FormEvent) {
    e.preventDefault();
    const found = validateProfile(form);
    setErrors(found);
    if (Object.keys(found).length) {
      setResult({ ok: false, text: "Check the highlighted fields." });
      return;
    }
    setSaving(true);
    const error = await saveProfile(form);
    setSaving(false);
    setResult(error ? { ok: false, text: error } : { ok: true, text: "Profile saved." });
  }

  const err = (k: keyof typeof errors) =>
    errors[k] ? <span className="field-error">{errors[k]}</span> : null;

  return (
    <form className="form settings" noValidate onSubmit={save}>
      <div className="photo-setting">
        <Avatar size={72} />
        <label className="btn btn-outline upload-btn">
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              try {
                await changePhoto(await fileToAvatar(f));
              } catch {
                setPhotoError("That file couldn’t be read as an image. Try a JPEG or PNG.");
              }
              setBusy(false);
              e.target.value = "";
            }}
          />
          {busy ? "Saving…" : profile.photo ? "Change photo" : "Upload photo"}
        </label>
        {profile.photo && (
          <button
            type="button"
            className="text-btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await changePhoto(undefined);
              setBusy(false);
            }}
          >
            Remove
          </button>
        )}
      </div>
      {photoError && (
        <div className="notice error" role="alert">
          <strong>Couldn’t update your photo</strong>
          <p>{photoError}</p>
        </div>
      )}
      <label className="field">
        <span className="field-label">Display name</span>
        <input
          value={form.displayName}
          maxLength={DISPLAY_NAME_MAX}
          aria-invalid={!!errors.displayName}
          onChange={(e) => edit({ displayName: e.target.value })}
        />
        {err("displayName")}
      </label>
      <label className="field">
        <span className="field-label">Username</span>
        <input value={`@${profile.username}`} disabled readOnly />
        <span className="field-hint">
          Your username is shown on every listing and can’t be changed.
        </span>
      </label>
      {mode === "supabase" && account && (
        <label className="field">
          <span className="field-label">Email</span>
          <input value={account.email} disabled readOnly />
        </label>
      )}
      <label className="field">
        <span className="field-label">Bio</span>
        <textarea
          rows={3}
          maxLength={BIO_MAX}
          value={form.bio}
          onChange={(e) => edit({ bio: e.target.value })}
        />
        <span className="field-hint">
          {form.bio.length}/{BIO_MAX}
        </span>
        {err("bio")}
      </label>
      <StylePrefs />
      <BrowseLocation />
      <h2 className="form-h">Your area</h2>
      <p className="field-hint">
        Shown on your profile as city and state, and suggested as the location of new listings. Your
        ZIP code stays private. Never share your street address publicly.
      </p>
      <div className="two">
        <label className="field">
          <span className="field-label">City</span>
          <input
            value={form.shipFrom.city}
            aria-invalid={!!errors.city}
            onChange={(e) => editShip({ city: e.target.value })}
          />
          {err("city")}
        </label>
        <label className="field">
          <span className="field-label">State</span>
          <input
            value={form.shipFrom.state}
            maxLength={2}
            aria-invalid={!!errors.state}
            onChange={(e) =>
              editShip({ state: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })
            }
          />
          {err("state")}
        </label>
      </div>
      <label className="field">
        <span className="field-label">ZIP code</span>
        <input
          inputMode="numeric"
          maxLength={5}
          value={form.shipFrom.zip}
          aria-invalid={!!errors.zip}
          onChange={(e) => editShip({ zip: e.target.value.replace(/\D/g, "") })}
        />
        {err("zip")}
      </label>
      {result && (
        <div className={`notice ${result.ok ? "" : "error"}`} role={result.ok ? "status" : "alert"}>
          <strong>{result.ok ? "Saved" : "Couldn’t save your profile"}</strong>
          {!result.ok || result.text !== "Profile saved." ? <p>{result.text}</p> : null}
        </div>
      )}
      <button type="submit" className="btn btn-primary" disabled={saving || !dirty}>
        {saving ? "Saving…" : "Save profile"}
      </button>

      {mode === "supabase" && (
        <>
          <h2 className="form-h">Account</h2>
          <button type="button" className="btn btn-outline" onClick={() => void signOut()}>
            Log out
          </button>
        </>
      )}

      <h2 className="form-h">Prototype data</h2>
      <p className="field-hint">
        {catalogSource === "supabase"
          ? "Listings, saves, moodboards, messages and your profile are stored in the OOTDed database. Your browsing location, recent searches and Sell draft are kept in this browser."
          : "Everything, including messages, lives in this browser only."}{" "}
        Resetting clears what this account keeps on this device.
      </p>
      <button
        type="button"
        className="btn btn-outline"
        onClick={() => {
          if (!confirm) return setConfirm(true);
          const keys = storageKeys(mode === "local" ? "local" : (account?.userId ?? "guest"));
          localStorage.removeItem(keys.main);
          localStorage.removeItem(keys.draft);
          localStorage.removeItem(
            `ootded:messages:${mode === "local" ? "local" : (account?.userId ?? "guest")}`,
          );
          window.location.hash = "#/";
          window.location.reload();
        }}
      >
        {confirm ? "Tap again to reset everything" : "Reset prototype data"}
      </button>
    </form>
  );
}

/** Where the person browses from (Discover's Nearby feed and distance filters). */
function BrowseLocation() {
  const { location, setLocation } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <h2 className="form-h">Location preferences</h2>
      <p className="field-hint">
        Used to show nearby pieces and distances. Only a city is stored, never your exact location.
      </p>
      <div className="location-current">
        <Icon.Pin />
        <span>
          {location.place ? (
            <>
              <strong>{location.place.label}</strong> · {radiusLabel(location.radius)}
            </>
          ) : (
            "No location set"
          )}
        </span>
        <button type="button" className="text-btn" onClick={() => setOpen(true)}>
          {location.place ? "Change" : "Set location"}
        </button>
      </div>
      {open && (
        <LocationSheet initial={location} onSave={setLocation} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

/** Lets a seller set one of their pieces to Available, Pending or Sold. */
function StatusPicker({ id, name, status }: { id: string; name: string; status: Status }) {
  const { setItemStatus } = useStore();
  return (
    <label className="row-status">
      <span className="sr-only">Status of {name}</span>
      <select value={status} onChange={(e) => setItemStatus(id, e.target.value as Status)}>
        {(["available", "pending", "sold"] as const).map((s) => (
          <option key={s} value={s}>
            {statusLabel[s]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Styles the person likes, used to rank the For You feed. Each tap saves. */
function StylePrefs() {
  const { account, saveStylePrefs } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const prefs = account?.stylePrefs ?? [];
  return (
    <fieldset className="field style-prefs">
      <legend className="form-h">Your styles</legend>
      <p className="field-hint">Pick the styles you love. For You shows matching looks first.</p>
      <div className="filter-options">
        {styleOptions.map((s) => {
          const on = prefs.includes(s);
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              className={`chip-btn ${on ? "is-on" : ""}`}
              onClick={async () => {
                setError(null);
                const e = await saveStylePrefs(on ? prefs.filter((x) => x !== s) : [...prefs, s]);
                if (e) setError(e);
              }}
            >
              {s}
            </button>
          );
        })}
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Shortcuts to the person's saved looks, pieces and moodboards. */
function SavedSection() {
  const { savedOutfits, savedItems, boards } = useStore();
  const links: [string, string, number][] = [
    ["#/saved", "Saved looks", savedOutfits.size],
    ["#/saved/items", "Saved pieces", savedItems.size],
    ["#/saved/boards", "Moodboards", boards.length],
  ];
  return (
    <ul className="profile-links">
      {links.map(([href, label, n]) => (
        <li key={href}>
          <a href={href}>
            <strong>{label}</strong>
            <span className="item-meta">{n}</span>
            <span className="link-arrow">View</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Profile({ tab }: { tab?: string }) {
  const { listings, profile } = useStore();
  const { conversations, unreadTotal } = useMessaging();
  const initial = (SECTIONS.find(([id]) => id === tab)?.[0] ?? "looks") as SectionId;
  const [active, setActive] = useState<SectionId>(initial);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const bar = tabsRef.current;
    const el = bar?.querySelector<HTMLElement>(".is-active");
    if (bar && el)
      bar.scrollLeft += el.getBoundingClientRect().left - bar.getBoundingClientRect().left - 16;
  }, [active]);

  const myItems = listings.flatMap((l) => l.items.map((item) => ({ outfit: l, item })));
  const byStatus = (st: Status) => myItems.filter(({ item }) => item.status === st);
  const availableItems = byStatus("available");
  const pendingItems = byStatus("pending");
  const soldItems = byStatus("sold");
  const listingRow = ({ outfit, item }: (typeof myItems)[number]) => (
    <ItemRow key={item.id} outfit={outfit} item={item}>
      <span className="row-earn">
        <StatusPicker id={item.id} name={item.name} status={item.status} />
        <a
          className="text-btn row-edit"
          href={`#/edit/${item.id}`}
          aria-label={`Edit ${item.name}`}
        >
          Edit
        </a>
      </span>
    </ItemRow>
  );
  const counts: Record<SectionId, number | null> = {
    looks: listings.length,
    listings: availableItems.length,
    pending: pendingItems.length || null,
    sold: soldItems.length || null,
    saved: null,
    messages: unreadTotal || null,
    settings: null,
  };
  const empty = (title: string, body: string, cta = true) => (
    <div className="no-results">
      <h2>{title}</h2>
      <p>{body}</p>
      {cta && (
        <a className="btn btn-primary" href="#/sell">
          Sell a look
        </a>
      )}
    </div>
  );

  function pick(id: SectionId) {
    setActive(id);
    history.replaceState(null, "", `#/profile/${id}`); // no reload, keeps the tab shareable
  }

  return (
    <>
      <Header />
      <main className="detail narrow profile-page">
        <div className="profile-head">
          <Avatar size={72} />
          <div>
            <h1>{profile.displayName || "Your Closet"}</h1>
            <span className="item-meta">@{profile.username}</span>
          </div>
        </div>
        <p className="bio">{profile.bio || "Add a short bio in Settings."}</p>
        <dl className="stats">
          <div>
            <dt>Looks</dt>
            <dd>{listings.length}</dd>
          </div>
          <div>
            <dt>Active</dt>
            <dd>{availableItems.length + pendingItems.length}</dd>
          </div>
          <div>
            <dt>Sold</dt>
            <dd>{soldItems.length}</dd>
          </div>
        </dl>

        <div
          className="occasion-list tabs profile-tabs"
          role="tablist"
          aria-label="Profile sections"
          ref={tabsRef}
        >
          {SECTIONS.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={active === id}
              className={active === id ? "is-active" : ""}
              onClick={() => pick(id)}
            >
              {label}
              {counts[id] ? <span className="tab-count">{counts[id]}</span> : null}
            </button>
          ))}
        </div>

        {active === "looks" &&
          (listings.length ? (
            <div className="saved-grid">
              {listings.map((l) => (
                <OutfitCard key={l.id} outfit={l} />
              ))}
            </div>
          ) : (
            empty("No looks yet.", "Turn an outfit photo into listings in a few minutes.")
          ))}

        {active === "listings" &&
          (availableItems.length ? (
            <>
              <p className="field-hint listing-hint">
                Mark a piece Pending while you arrange a handover with a buyer, and Sold once it’s
                gone. Shoppers see the change right away.
              </p>
              <div className="item-list">{availableItems.map(listingRow)}</div>
            </>
          ) : (
            empty(
              "No active listings.",
              "Published pieces appear here until they’re pending or sold.",
            )
          ))}

        {active === "pending" &&
          (pendingItems.length ? (
            <>
              <p className="field-hint listing-hint">
                Pending pieces stay visible, labelled Pending. Set one back to Available if the deal
                falls through.
              </p>
              <div className="item-list">{pendingItems.map(listingRow)}</div>
            </>
          ) : (
            empty(
              "Nothing pending.",
              "When you agree a sale with a buyer in Messages, mark the piece Pending here or on its listing.",
              false,
            )
          ))}

        {active === "sold" &&
          (soldItems.length ? (
            <>
              <p className="field-hint listing-hint">
                Sold by mistake? Set a piece back to Available to relist it.
              </p>
              <div className="item-list">{soldItems.map(listingRow)}</div>
            </>
          ) : (
            empty("Nothing sold yet.", "Pieces you mark as Sold are collected here.", false)
          ))}

        {active === "saved" && <SavedSection />}

        {active === "messages" &&
          (conversations.length ? (
            <>
              <ConversationList list={conversations.slice(0, 5)} />
              <a className="btn btn-outline" href="#/messages">
                Open all messages
              </a>
            </>
          ) : (
            <div className="no-results">
              <h2>No conversations yet.</h2>
              <p>Message a seller from any piece, or reply to buyers interested in yours.</p>
              <a className="btn btn-primary" href="#/messages">
                Go to Messages
              </a>
            </div>
          ))}

        {active === "settings" && <Settings />}
      </main>
    </>
  );
}
