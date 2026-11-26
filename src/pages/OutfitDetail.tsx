import { useState } from "react";
import { effectiveStatus, money, outfitById, photoUrl, statusLabel } from "../data";
import { useStore } from "../store";
import { BoardSheet } from "../components/BoardSheet";
import { Header, Icon, ItemRow, SaveButton } from "../components/ui";

export function OutfitDetail({ id }: { id: string }) {
  const outfit = outfitById(id);
  const { savedOutfits, toggleOutfit, purchased, applySearch } = useStore();
  const [active, setActive] = useState<string | null>(null);
  const [boards, setBoards] = useState(false);
  if (!outfit) return <NotFound />;

  const saved = savedOutfits.has(outfit.id);
  const left = outfit.items.filter((i) => effectiveStatus(i, purchased) === "available").length;

  function openTag(itemId: string) {
    const canHover = window.matchMedia("(hover: hover)").matches;
    // On touch screens the first tap previews the piece, the second opens it.
    if (canHover || active === itemId) window.location.hash = `#/product/${itemId}`;
    else setActive(itemId);
  }

  return (
    <>
      <Header title="The look" />
      <main className="detail look-layout">
        <section className="look-photo-wrap">
          <div
            className="look-photo"
            onClick={(e) => e.target === e.currentTarget && setActive(null)}
          >
            <img
              src={photoUrl(outfit.image)}
              alt={`${outfit.occasion} outfit worn by ${outfit.seller}`}
              onClick={() => setActive(null)}
            />
            {outfit.items.map((item, n) => {
              if (item.untagged) return null;
              const status = effectiveStatus(item, purchased);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`shop-tag tag-${status} ${active === item.id ? "is-open" : ""} ${item.tag[0] > 58 ? "flip" : ""}`}
                  style={{ left: `${item.tag[0]}%`, top: `${item.tag[1]}%` }}
                  aria-label={`${item.brand} ${item.name}, ${money(item.price)}, ${statusLabel[status]}. Open product`}
                  onClick={() => openTag(item.id)}
                >
                  <span className="tag-dot">{status === "sold" ? "×" : n + 1}</span>
                  <span className="tag-label">
                    <em>{item.brand}</em>
                    {item.name}
                    <b>{status === "available" ? money(item.price) : statusLabel[status]}</b>
                  </span>
                </button>
              );
            })}
            <SaveButton saved={saved} onToggle={() => toggleOutfit(outfit.id)} label="this look" />
          </div>
          <p className="tag-hint">Tap a dot to shop that piece</p>
        </section>

        <section className="look-info">
          <div className="seller-row">
            <span className="avatar" aria-hidden>
              {outfit.seller[1].toUpperCase()}
            </span>
            <div>
              <strong>{outfit.seller}</strong>
              <span className="item-meta">
                {outfit.rating > 0 ? (
                  <>
                    <Icon.Star /> {outfit.rating.toFixed(1)} · {outfit.sales} sales ·{" "}
                    {outfit.location}
                  </>
                ) : (
                  "New seller · just listed"
                )}
              </span>
            </div>
          </div>

          <p className="caption">{outfit.caption}</p>
          <ul className="chips" aria-label="Occasion tags">
            {outfit.tags.map((t) => (
              <li key={t}>
                <a href="#/search" onClick={() => applySearch({ query: t })}>
                  {t}
                </a>
              </li>
            ))}
          </ul>
          <button
            className={`btn btn-outline ${saved ? "is-saved" : ""}`}
            type="button"
            aria-pressed={saved}
            onClick={() => toggleOutfit(outfit.id)}
          >
            {saved ? "Saved to your looks" : "Save this look"}
          </button>
          {saved && (
            <button type="button" className="text-btn left" onClick={() => setBoards(true)}>
              Add to moodboard
            </button>
          )}

          <section className="shop-look">
            <div className="section-head">
              <h2>Shop This Look</h2>
              <span className="item-meta">
                {left === 0
                  ? "All pieces sold"
                  : `${left} of ${outfit.items.length} available · buy each piece separately`}
              </span>
            </div>
            <div className="item-list">
              {outfit.items.map((item) => (
                <ItemRow key={item.id} outfit={outfit} item={item} />
              ))}
            </div>
          </section>
        </section>
      </main>
      {boards && <BoardSheet kind="outfit" id={outfit.id} onClose={() => setBoards(false)} />}
    </>
  );
}

export function NotFound() {
  return (
    <>
      <Header title="Not found" />
      <main className="detail placeholder">
        <h1>We couldn't find that.</h1>
        <a className="btn btn-outline" href="#/">
          Back to Discover
        </a>
      </main>
    </>
  );
}
