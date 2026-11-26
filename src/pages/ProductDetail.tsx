import { useState } from "react";
import { effectiveStatus, itemById, money, photoUrl } from "../data";
import { useStore } from "../store";
import { BoardSheet } from "../components/BoardSheet";
import { Header, Icon, ItemCrop, SaveButton, StatusBadge } from "../components/ui";
import { NotFound } from "./OutfitDetail";

export function ProductDetail({ id }: { id: string }) {
  const found = itemById(id);
  const { savedItems, toggleItem, bag, addToBag, purchased } = useStore();
  const [view, setView] = useState(0);
  const [boards, setBoards] = useState(false);
  if (!found) return <NotFound />;

  const { outfit, item } = found;
  const status = effectiveStatus(item, purchased);
  const saved = savedItems.has(item.id);
  const inBag = bag.includes(item.id);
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
                {status === "sold" ? "Sold" : "Reserved"}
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
          <StatusBadge status={status} />

          <div className="actions">
            <button
              className="btn btn-primary"
              type="button"
              disabled={status !== "available" || !!outfit.mine}
              onClick={() => {
                window.location.hash = `#/checkout/${item.id}`;
              }}
            >
              {outfit.mine
                ? "This is your listing"
                : status === "available"
                  ? "Buy now"
                  : status === "reserved"
                    ? "Reserved for another buyer"
                    : "Sold"}
            </button>
            <div className="actions-row">
              {inBag ? (
                <a className="btn btn-outline" href="#/bag">
                  In your bag · View
                </a>
              ) : (
                <button
                  className="btn btn-outline"
                  type="button"
                  disabled={status !== "available" || !!outfit.mine}
                  onClick={() => addToBag(item.id)}
                >
                  Add to bag
                </button>
              )}
              <SaveButton
                inline
                saved={saved}
                onToggle={() => toggleItem(item.id)}
                label={item.name}
              />
            </div>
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

          <a className="seller-card" href={`#/outfit/${outfit.id}`}>
            <span className="avatar" aria-hidden>
              {outfit.seller[1].toUpperCase()}
            </span>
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
                {outfit.location} · {outfit.reply}
              </span>
            </div>
            <span className="link-arrow">View look</span>
          </a>

          <div className="assurance">
            <div>
              <Icon.Truck />
              <p>
                <strong>Shipping</strong>Ships within 2 business days with tracking. $6.50 flat
                rate, free over $75 from this seller.
              </p>
            </div>
            <div>
              <Icon.Shield />
              <p>
                <strong>Buyer Protection</strong>Your payment is held until you confirm delivery.
                Full refund if it isn't as described.
              </p>
            </div>
          </div>
        </section>
      </main>
      {boards && <BoardSheet kind="item" id={item.id} onClose={() => setBoards(false)} />}
    </>
  );
}
