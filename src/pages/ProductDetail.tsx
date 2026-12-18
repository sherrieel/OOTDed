import { useState } from "react";
import { deliveryLabel, itemById, money, photoUrl } from "../data";
import { distanceLabel, distanceTo } from "../location";
import { sellerOf, useMessaging, useStartChat } from "../messaging";
import { useStore } from "../store";
import { BoardSheet } from "../components/BoardSheet";
import { Header, Icon, ItemCrop, StatusBadge } from "../components/ui";
import { NotFound } from "./OutfitDetail";

export function ProductDetail({ id }: { id: string }) {
  const found = itemById(id);
  const { savedItems, toggleItem, location } = useStore();
  const { online } = useMessaging();
  const startChat = useStartChat();
  const [view, setView] = useState(0);
  const [boards, setBoards] = useState(false);
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  if (!found) return <NotFound />;

  const { outfit, item } = found;
  const status = item.status;
  const saved = savedItems.has(item.id);
  const seller = sellerOf(outfit, online);
  const miles = distanceTo(location.place, outfit.area);
  const area = outfit.area?.label ?? outfit.location;
  const off = item.retail > 0 ? Math.round((1 - item.price / item.retail) * 100) : 0;
  const views: { label: string; zoom: number; offset: [number, number]; photo?: string }[] = item
    .photos?.length
    ? item.photos
        .slice(0, 4)
        .map((photo, n) => ({ label: `Photo ${n + 1}`, zoom: 1, offset: [0, 0], photo }))
    : [
        { label: "Front", zoom: item.zoom, offset: [0, 0] },
        { label: "Detail", zoom: item.zoom * 1.6, offset: [0, 0] },
        { label: "Fit", zoom: item.zoom * 1.25, offset: [0, -3] },
      ];
  const original = views.length;

  return (
    <>
      <Header title="The piece" />
      <main className="detail product-layout">
        <section className="gallery">
          <div className="gallery-main">
            {view < original ? (
              <ItemCrop
                outfit={outfit}
                item={item}
                zoom={views[view].zoom}
                offset={views[view].offset}
                photo={views[view].photo}
                className={`gallery-image is-${status}`}
              />
            ) : (
              <img
                className="gallery-image original"
                src={photoUrl(outfit.image)}
                alt="Original outfit photo"
              />
            )}
            <span className="gallery-chip">
              {view < original ? "Current photo" : "Original outfit photo"}
            </span>
            {status !== "available" && (
              <span className={`gallery-status status-${status}`}>
                {status === "sold" ? "Sold" : "Pending"}
              </span>
            )}
          </div>
          <div className="thumbs" role="tablist" aria-label="Product photos">
            {views.map((v, n) => (
              <button
                key={v.label}
                role="tab"
                aria-selected={view === n}
                className={view === n ? "is-active" : ""}
                onClick={() => setView(n)}
                aria-label={`${v.label} photo`}
              >
                <ItemCrop
                  outfit={outfit}
                  item={item}
                  zoom={v.zoom}
                  offset={v.offset}
                  photo={v.photo}
                />
              </button>
            ))}
            <button
              role="tab"
              aria-selected={view === original}
              className={view === original ? "is-active" : ""}
              onClick={() => setView(original)}
              aria-label="Original outfit photo"
            >
              <img src={photoUrl(outfit.image)} alt="" />
            </button>
          </div>
        </section>

        <section className="product-info">
          <span className="item-brand">{item.brand}</span>
          <h1 className="product-title">{item.name}</h1>
          <div className="price-block">
            <b className={status === "sold" ? "is-struck" : ""}>{money(item.price)}</b>
            {item.retail > 0 && <s>{money(item.retail)} retail</s>}
            {off > 0 && <span className="off">{off}% off</span>}
          </div>
          <p className="price-note">
            Asking price · {item.negotiable ? "Open to offers" : "Firm price"}
          </p>
          <StatusBadge status={status} />

          <ul className="listing-facts" aria-label="Pickup and shipping">
            <li>
              <Icon.Pin />
              <span>
                <strong>{area || "Location not shared"}</strong>
                {miles !== null
                  ? ` · ${distanceLabel(miles)} away`
                  : location.place
                    ? ""
                    : " · Set your location to see the distance"}
              </span>
            </li>
            <li>
              <Icon.Truck />
              <span>
                <strong>{deliveryLabel(outfit)}</strong>
                {" · arranged with the seller"}
              </span>
            </li>
          </ul>

          <div className="actions">
            {outfit.mine ? (
              <a className="btn btn-primary" href={`#/edit/${item.id}`}>
                Edit your listing
              </a>
            ) : (
              <button
                className="btn btn-primary"
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setChatError(null);
                  const e = await startChat(seller, item.id);
                  setBusy(false);
                  if (e) setChatError(e);
                }}
              >
                {busy ? "Opening chat…" : "Message Seller"}
              </button>
            )}
            <div className="actions-row">
              <button
                className={`btn btn-outline ${saved ? "is-saved" : ""}`}
                type="button"
                aria-pressed={saved}
                onClick={() => toggleItem(item.id)}
              >
                <Icon.Bookmark filled={saved} size={18} />
                {saved ? "Saved" : "Save"}
              </button>
            </div>
            {chatError && (
              <p className="field-error" role="alert">
                {chatError}
              </p>
            )}
          </div>

          {saved && (
            <button type="button" className="text-btn left" onClick={() => setBoards(true)}>
              Add to moodboard
            </button>
          )}

          <dl className="specs">
            <div>
              <dt>Size</dt>
              <dd>{item.size}</dd>
            </div>
            <div>
              <dt>Measurements</dt>
              <dd>{item.measure}</dd>
            </div>
            <div>
              <dt>Condition</dt>
              <dd>{item.condition}</dd>
            </div>
            <div>
              <dt>Times worn</dt>
              <dd>{item.worn === 1 ? "Once" : `${item.worn} times`}</dd>
            </div>
          </dl>

          <div className="prose">
            <h2>Description</h2>
            <p>{item.desc}</p>
            <h2>Flaws</h2>
            <p>{item.flaws}</p>
          </div>

          <a className="seller-card" href={`#/seller/${seller.username}`}>
            {seller.avatar ? (
              <img className="avatar" src={seller.avatar} alt="" />
            ) : (
              <span className="avatar" aria-hidden>
                {outfit.seller[1].toUpperCase()}
              </span>
            )}
            <div>
              <strong>{outfit.seller}</strong>
              <span className="item-meta">
                {outfit.rating > 0 ? (
                  <>
                    <Icon.Star /> {outfit.rating.toFixed(1)} · {outfit.sales} sales
                  </>
                ) : (
                  "New seller"
                )}
              </span>
              <span className="item-meta">
                {area}
                {outfit.reply ? ` · ${outfit.reply}` : ""}
              </span>
            </div>
            <span className="link-arrow">View profile</span>
          </a>
          <a className="text-btn left" href={`#/outfit/${outfit.id}`}>
            See the full look
          </a>

          <div className="notice how-it-works">
            <strong>How buying works on OOTDed</strong>
            <p>
              Message the seller to ask questions, agree on a price and arrange local pickup or
              shipping between yourselves. OOTDed does not process payments, handle shipping or
              offer buyer protection.
            </p>
          </div>
        </section>
      </main>
      {boards && <BoardSheet kind="item" id={item.id} onClose={() => setBoards(false)} />}
    </>
  );
}
