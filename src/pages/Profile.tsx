import { useEffect, useRef, useState, type FormEvent } from "react";
import { BIO_MAX, DISPLAY_NAME_MAX, validateProfile, type ProfileEdits } from "../api/profile";
import { useAuth } from "../auth";
import { catalogSource, effectiveStatus, itemById, statusLabel, type Status } from "../data";
import { REQUEST_STATUS_LABEL } from "../api/requests";
import { styles as styleOptions } from "../search";
import { usd } from "../commerce";
import { Header, Icon, ItemRow } from "../components/ui";
import { fileToAvatar } from "../sell";
import { saleEarnings } from "../sales";
import { storageKeys, useStore } from "../store";
import { OutfitCard } from "./Discover";
import { OrderList } from "./Orders";
import { SalesSection, SaleStatusBadge, SaleThumb } from "./Sales";
import "../profile.css";

const SECTIONS = [
  ["looks", "My Looks"],
  ["listings", "Active Listings"],
  ["sold", "Sold Items"],
  ["purchases", "Purchases"],
  ["requests", "Requests"],
  ["sales", "Sales"],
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
      <h2 className="form-h">Ship-from address</h2>
      <p className="field-hint">
        Used on your prepaid shipping labels. Only city, state and ZIP are needed. Shoppers see your
        city and state; your ZIP code stays private.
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
          ? "Looks for sale and your profile are stored in the OOTDed database. Your own listings, saves, moodboards, bag, orders and sales are still kept in this browser, separately for each account."
          : "Everything lives in this browser only."}{" "}
        Resetting clears this account’s listings, saves, bag, orders and sales on this device.
      </p>
      <button
        type="button"
        className="btn btn-outline"
        onClick={() => {
          if (!confirm) return setConfirm(true);
          const keys = storageKeys(mode === "local" ? "local" : (account?.userId ?? "guest"));
          localStorage.removeItem(keys.main);
          localStorage.removeItem(keys.draft);
          window.location.hash = "#/";
          window.location.reload();
        }}
      >
        {confirm ? "Tap again to reset everything" : "Reset prototype data"}
      </button>
    </form>
  );
}

/** Lets a seller set one of their pieces to Available, Reserved or Sold. */
function StatusPicker({ id, name, status }: { id: string; name: string; status: Status }) {
  const { setItemStatus } = useStore();
  return (
    <label className="row-status">
      <span className="sr-only">Status of {name}</span>
      <select value={status} onChange={(e) => setItemStatus(id, e.target.value as Status)}>
        {(["available", "reserved", "sold"] as const).map((s) => (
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

/** Purchase requests: answer the ones you received, follow the ones you sent. */
function RequestsSection() {
  const { requests, answerRequest, cancelRequest } = useStore();
  const { mode } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const received = requests.filter((r) => r.direction === "received");
  const sent = requests.filter((r) => r.direction === "sent");
  const act = async (id: string, work: () => Promise<string | null>) => {
    setBusy(id);
    setError(null);
    const e = await work();
    setBusy(null);
    if (e) setError(e);
  };
  if (mode === "local")
    return <p className="field-hint">Purchase requests need a Supabase connection.</p>;

  const row = (r: (typeof requests)[number]) => {
    const found = itemById(r.itemId);
    const who = r.direction === "received" ? `From @${r.buyer}` : `To @${r.seller}`;
    const details = (
      <span className="request-meta">
        <span className={`request-pill is-${r.status}`}>
          {r.direction === "received" && r.status === "pending"
            ? "Needs your answer"
            : r.status === "accepted" && found?.item.status !== "reserved"
              ? "Accepted earlier · no longer reserved"
              : r.direction === "received" && r.status === "accepted"
                ? "Accepted · piece reserved"
                : REQUEST_STATUS_LABEL[r.status]}
        </span>
        <span className="item-meta">{who}</span>
        {r.message && <span className="request-message">“{r.message}”</span>}
        {r.status === "pending" &&
          (r.direction === "received" ? (
            <span className="request-buttons">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy === r.id}
                onClick={() => void act(r.id, () => answerRequest(r.id, true))}
              >
                Accept
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={busy === r.id}
                onClick={() => void act(r.id, () => answerRequest(r.id, false))}
              >
                Decline
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="text-btn left"
              disabled={busy === r.id}
              onClick={() => void act(r.id, () => cancelRequest(r.id))}
            >
              Cancel request
            </button>
          ))}
      </span>
    );
    return (
      <li key={r.id} className="request-row">
        {found ? (
          <ItemRow outfit={found.outfit} item={found.item}>
            <span />
          </ItemRow>
        ) : (
          <p className="item-meta">This piece is no longer listed.</p>
        )}
        {details}
      </li>
    );
  };

  return (
    <div className="requests">
      {error && (
        <div className="notice error" role="alert">
          <strong>That didn’t work</strong>
          <p>{error}</p>
        </div>
      )}
      <h2 className="form-h">Received</h2>
      {received.length ? (
        <ul className="request-list">{received.map(row)}</ul>
      ) : (
        <p className="field-hint">
          No requests yet. When a shopper asks you to hold a piece, accept or decline it here.
          Accepting reserves the piece for them.
        </p>
      )}
      <h2 className="form-h">Sent</h2>
      {sent.length ? (
        <ul className="request-list">{sent.map(row)}</ul>
      ) : (
        <p className="field-hint">
          Use “Request to buy” on any available piece to ask the seller to hold it.
        </p>
      )}
    </div>
  );
}

export function Profile({ tab }: { tab?: string }) {
  const { listings, purchased, orders, sales, profile, requests } = useStore();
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
  const activeItems = myItems.filter(({ item }) => effectiveStatus(item, purchased) !== "sold");
  // Pieces the seller marked Sold themselves (simulated sales are under Sold Items / Sales).
  const markedSold = myItems.filter(
    ({ item }) => item.status === "sold" && !purchased.has(item.id),
  );
  const listingRow = ({ outfit, item }: (typeof myItems)[number]) => (
    <ItemRow key={item.id} outfit={outfit} item={item}>
      <span className="row-earn">
        <span className="item-meta">You earn</span>
        <b>{usd(Math.round(item.price * 90) / 100)}</b>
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
  const ratings = sales.filter((s) => s.rating).map((s) => s.rating as number);
  const rating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const unread = sales.filter((s) => s.unread).length;
  const counts: Record<SectionId, number | null> = {
    looks: listings.length,
    listings: activeItems.length,
    sold: sales.length,
    purchases: orders.length,
    requests:
      requests.filter((r) => r.direction === "received" && r.status === "pending").length || null,
    sales: unread || null,
    settings: null,
  };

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
            <dt>Seller rating</dt>
            <dd>
              {rating ? (
                <>
                  <Icon.Star /> {rating.toFixed(1)}
                </>
              ) : (
                "New"
              )}
            </dd>
            <span className="item-meta">
              {rating
                ? `${ratings.length} ${ratings.length === 1 ? "review" : "reviews"}`
                : "No reviews yet"}
            </span>
          </div>
          <div>
            <dt>Items sold</dt>
            <dd>{sales.length}</dd>
          </div>
          <div>
            <dt>Active listings</dt>
            <dd>{activeItems.length}</dd>
          </div>
        </dl>

        <div
          className="occasion-list tabs profile-tabs"
          role="tablist"
          aria-label="Profile sections"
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
            <div className="no-results">
              <h2>No looks yet.</h2>
              <p>Turn an outfit photo into shoppable listings in a few minutes.</p>
              <a className="btn btn-primary" href="#/sell">
                Start selling
              </a>
            </div>
          ))}

        {active === "listings" && (
          <>
            {activeItems.length ? (
              <>
                <p className="field-hint listing-hint">
                  Set each piece to Available, Reserved (on hold for a buyer) or Sold. Shoppers see
                  the change right away.
                </p>
                <div className="item-list">{activeItems.map(listingRow)}</div>
              </>
            ) : (
              <div className="no-results">
                <h2>No active listings.</h2>
                <p>Published pieces appear here until they sell.</p>
                <a className="btn btn-primary" href="#/sell">
                  Sell a look
                </a>
              </div>
            )}
            {markedSold.length > 0 && (
              <>
                <h2 className="form-h">Marked as sold</h2>
                <p className="field-hint listing-hint">
                  Sold somewhere else, or by mistake? Set a piece back to Available to relist it.
                </p>
                <div className="item-list">{markedSold.map(listingRow)}</div>
              </>
            )}
          </>
        )}

        {active === "sold" &&
          (sales.length ? (
            <ul className="sold-grid">
              {sales.map((s) => (
                <li key={s.id}>
                  <a href={`#/sale/${s.id}`} className="sold-card">
                    <div className="sold-photo">
                      <SaleThumb sale={s} />
                      <span className="card-status status-sold">Sold</span>
                    </div>
                    <span className="item-brand">{s.line.brand}</span>
                    <strong>{s.line.name}</strong>
                    <span className="item-meta">
                      {usd(s.line.price)} ·{" "}
                      {new Date(s.placedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                    <SaleStatusBadge status={s.status} />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="no-results">
              <h2>Nothing sold yet.</h2>
              <p>Pieces that sell will be collected here.</p>
            </div>
          ))}

        {active === "purchases" && <OrderList />}
        {active === "sales" && <SalesSection />}
        {active === "requests" && <RequestsSection />}
        {active === "settings" && <Settings />}
      </main>
    </>
  );
}
