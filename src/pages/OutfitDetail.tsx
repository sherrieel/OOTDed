import { useState } from "react";
import { deliveryLabel, money, outfitById, photoUrl, statusLabel } from "../data";
import { placeLine } from "../location";
import { useStore } from "../store";
import { BoardSheet } from "../components/BoardSheet";
import { Header, Icon, ItemRow, LikeButton, SaveButton } from "../components/ui";
import { Comments } from "../components/Comments";

export function OutfitDetail({ id }: { id: string }) {
  const outfit = outfitById(id);
  const { savedOutfits, toggleOutfit, applySearch, commentCounts, location } = useStore();
  const [active, setActive] = useState<string | null>(null);
  const [boards, setBoards] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  if (!outfit) return <NotFound />;

  /** Shares a link to this look: the phone's share sheet where available, otherwise copy. */
  async function share() {
    const url = `${window.location.origin}${window.location.pathname}#/outfit/${outfit!.id}`;
    const text = `${outfit!.occasion} look by ${outfit!.seller} on OOTDed: shop each piece`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "OOTDed", text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared("Link copied. Paste it anywhere to share this look.");
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // closed the share sheet
      setShared(`Copy this link to share: ${url}`);
    }
  }

  const saved = savedOutfits.has(outfit.id);
  const left = outfit.items.filter((i) => i.status === "available").length;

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
              const status = item.status;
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
          <a className="seller-row" href={`#/seller/${outfit.seller.slice(1)}`}>
            {outfit.sellerAvatar ? (
              <img className="avatar" src={outfit.sellerAvatar} alt="" />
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
                  "New seller · just listed"
                )}
              </span>
              <span className="item-meta">
                {placeLine(location.place, outfit.area) ?? outfit.location} ·{" "}
                {deliveryLabel(outfit)}
              </span>
            </div>
          </a>

          <div className="social-bar">
            <LikeButton outfitId={outfit.id} className="is-large" />
            <a
              className="like-button is-large"
              href="#comments"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("comments")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <Icon.Comment size={18} />
              <span>
                {commentCounts.get(outfit.id) ?? 0}
                <span className="sr-only"> comments</span>
              </span>
            </a>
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
          <div className="look-actions">
            {saved && (
              <button type="button" className="text-btn left" onClick={() => setBoards(true)}>
                Add to moodboard
              </button>
            )}
            <button type="button" className="text-btn left" onClick={() => void share()}>
              Share this look
            </button>
          </div>
          {shared && (
            <p className="field-hint share-status" role="status">
              {shared}
            </p>
          )}

          <section className="shop-look">
            <div className="section-head">
              <h2>Shop This Look</h2>
              <span className="item-meta">
                {left === 0
                  ? outfit.items.every((i) => i.status === "sold")
                    ? "All pieces sold"
                    : "No pieces available right now"
                  : `${left} of ${outfit.items.length} available · each piece sold separately`}
              </span>
            </div>
            <div className="item-list">
              {outfit.items.map((item) => (
                <ItemRow key={item.id} outfit={outfit} item={item} />
              ))}
            </div>
          </section>
          <Comments outfitId={outfit.id} />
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
