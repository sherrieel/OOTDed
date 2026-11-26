import { useEffect, useRef, useState } from "react";
import { catalogSource, effectiveStatus } from "../data";
import { usd } from "../commerce";
import { Header, Icon, ItemRow } from "../components/ui";
import { fileToAvatar } from "../sell";
import { saleEarnings } from "../sales";
import { useStore } from "../store";
import { OutfitCard } from "./Discover";
import { OrderList } from "./Orders";
import { SalesSection, SaleStatusBadge, SaleThumb } from "./Sales";
import "../profile.css";

const SECTIONS = [
  ["looks", "My Looks"],
  ["listings", "Active Listings"],
  ["sold", "Sold Items"],
  ["purchases", "Purchases"],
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
  const { profile, setProfile } = useStore();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <div className="form settings">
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
              setProfile({ photo: await fileToAvatar(f) });
              setBusy(false);
            }}
          />
          {busy ? "Saving…" : profile.photo ? "Change photo" : "Upload photo"}
        </label>
        {profile.photo && (
          <button
            type="button"
            className="text-btn"
            onClick={() => setProfile({ photo: undefined })}
          >
            Remove
          </button>
        )}
      </div>
      <label className="field">
        <span className="field-label">Display name</span>
        <input
          value={profile.displayName}
          maxLength={30}
          onChange={(e) => setProfile({ displayName: e.target.value })}
        />
      </label>
      <label className="field">
        <span className="field-label">Username</span>
        <input value="@your.closet" disabled readOnly />
        <span className="field-hint">
          Your username is shown on every listing and can't be changed in this prototype.
        </span>
      </label>
      <label className="field">
        <span className="field-label">Bio</span>
        <textarea
          rows={3}
          maxLength={160}
          value={profile.bio}
          onChange={(e) => setProfile({ bio: e.target.value })}
        />
        <span className="field-hint">{profile.bio.length}/160</span>
      </label>
      <h2 className="form-h">Ship-from address</h2>
      <p className="field-hint">
        Used on your prepaid shipping labels. Only city, state and ZIP are needed.
      </p>
      <div className="two">
        <label className="field">
          <span className="field-label">City</span>
          <input
            value={profile.shipFrom.city}
            onChange={(e) =>
              setProfile({ shipFrom: { ...profile.shipFrom, city: e.target.value } })
            }
          />
        </label>
        <label className="field">
          <span className="field-label">State</span>
          <input
            value={profile.shipFrom.state}
            maxLength={2}
            onChange={(e) =>
              setProfile({ shipFrom: { ...profile.shipFrom, state: e.target.value.toUpperCase() } })
            }
          />
        </label>
      </div>
      <label className="field">
        <span className="field-label">ZIP code</span>
        <input
          inputMode="numeric"
          maxLength={5}
          value={profile.shipFrom.zip}
          onChange={(e) =>
            setProfile({
              shipFrom: { ...profile.shipFrom, zip: e.target.value.replace(/\D/g, "") },
            })
          }
        />
      </label>
      <h2 className="form-h">Prototype data</h2>
      <p className="field-hint">
        {catalogSource === "supabase"
          ? "Looks for sale come from the OOTDed database. Your own listings, saves, bag, orders and sales still live in this browser only."
          : "Everything lives in this browser only."}{" "}
        Resetting clears your listings, saves, bag, orders and sales, and restores the sample sale.
      </p>
      <button
        type="button"
        className="btn btn-outline"
        onClick={() => {
          if (!confirm) return setConfirm(true);
          localStorage.removeItem("ootded:v1");
          window.location.hash = "#/";
          window.location.reload();
        }}
      >
        {confirm ? "Tap again to reset everything" : "Reset prototype data"}
      </button>
    </div>
  );
}

export function Profile({ tab }: { tab?: string }) {
  const { listings, purchased, orders, sales, profile } = useStore();
  const initial = (SECTIONS.find(([id]) => id === tab)?.[0] ?? "looks") as SectionId;
  const [active, setActive] = useState<SectionId>(initial);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const bar = tabsRef.current;
    const el = bar?.querySelector<HTMLElement>(".is-active");
    if (bar && el)
      bar.scrollLeft += el.getBoundingClientRect().left - bar.getBoundingClientRect().left - 16;
  }, [active]);

  const activeItems = listings
    .flatMap((l) => l.items.map((item) => ({ outfit: l, item })))
    .filter(({ item }) => effectiveStatus(item, purchased) !== "sold");
  const ratings = sales.filter((s) => s.rating).map((s) => s.rating as number);
  const rating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const unread = sales.filter((s) => s.unread).length;
  const counts: Record<SectionId, number | null> = {
    looks: listings.length,
    listings: activeItems.length,
    sold: sales.length,
    purchases: orders.length,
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
            <span className="item-meta">@your.closet</span>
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

        {active === "listings" &&
          (activeItems.length ? (
            <div className="item-list">
              {activeItems.map(({ outfit, item }) => (
                <ItemRow key={item.id} outfit={outfit} item={item}>
                  <span className="row-earn">
                    <span className="item-meta">You earn</span>
                    <b>{usd(Math.round(item.price * 90) / 100)}</b>
                  </span>
                </ItemRow>
              ))}
            </div>
          ) : (
            <div className="no-results">
              <h2>No active listings.</h2>
              <p>Published pieces appear here until they sell.</p>
              <a className="btn btn-primary" href="#/sell">
                Sell a look
              </a>
            </div>
          ))}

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
        {active === "settings" && <Settings />}
      </main>
    </>
  );
}
