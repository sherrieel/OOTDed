import { effectiveStatus, occasions, outfits, photoUrl, type Outfit } from "../data";
import { useStore } from "../store";
import { Header, LikeButton, SaveButton } from "../components/ui";

const ASSET = `${import.meta.env.BASE_URL}assets`;

export function OutfitCard({ outfit, note }: { outfit: Outfit; note?: string }) {
  const { savedOutfits, toggleOutfit, purchased } = useStore();
  const total = outfit.items.length;
  const left = outfit.items.filter((i) => effectiveStatus(i, purchased) === "available").length;
  const allSold = outfit.items.every((i) => effectiveStatus(i, purchased) === "sold");
  const countLabel =
    left === 0
      ? allSold
        ? "Sold out"
        : "On hold"
      : left === total
        ? `${total} items`
        : `${left} of ${total} left`;
  return (
    <article className="outfit-card">
      <div className={`outfit-photo ${outfit.tall ? "is-tall" : "is-short"}`}>
        <a
          className="outfit-link"
          href={`#/outfit/${outfit.id}`}
          aria-label={`View ${outfit.seller}'s ${outfit.occasion} outfit`}
        >
          <img
            className="outfit-image"
            src={photoUrl(outfit.image)}
            alt={`${outfit.occasion} outfit worn by ${outfit.seller}`}
          />
        </a>
        <SaveButton
          saved={savedOutfits.has(outfit.id)}
          onToggle={() => toggleOutfit(outfit.id)}
          label={`${outfit.seller}'s outfit`}
        />
        <div className="item-count">
          <img src={`${ASSET}/ad6b4.svg`} alt="" />
          <span>{countLabel}</span>
        </div>
      </div>
      <div className="outfit-foot">
        <a className="outfit-meta" href={`#/outfit/${outfit.id}`}>
          <strong>{outfit.seller}</strong>
          <span>
            {outfit.occasion}
            {(note ?? (outfit.mine ? "Just listed" : "")) ? ` · ${note ?? "Just listed"}` : ""}
          </span>
        </a>
        <LikeButton outfitId={outfit.id} />
      </div>
    </article>
  );
}

function Masonry({ count, className, list }: { count: number; className: string; list: Outfit[] }) {
  // Round-robin keeps columns balanced as new looks are added or filtered.
  const cols: Outfit[][] = Array.from({ length: count }, () => []);
  list.forEach((o, i) => cols[i % count].push(o));
  return (
    <div className={className}>
      {cols
        .filter((c) => c.length)
        .map((col, n) => (
          <div className="outfit-column" key={n}>
            {col.map((o) => (
              <OutfitCard key={o.id} outfit={o} />
            ))}
          </div>
        ))}
    </div>
  );
}

export function Discover() {
  const { occasion, setOccasion, applySearch, purchased, signedIn, forYou, refreshForYou } =
    useStore();
  const isForYou = occasion === "For You";
  // For You keeps the order it was ranked in for this visit: saving, liking or adding to a
  // moodboard never reshuffles the feed under the person. Looks published meanwhile go first.
  const ranked = forYou
    ? [
        ...outfits.filter((o) => !forYou.order.includes(o.id)),
        ...forYou.order.flatMap((id) => outfits.find((o) => o.id === id) ?? []),
      ]
    : outfits;
  const personalized = isForYou && signedIn && !!forYou?.personalized;
  const visible = isForYou ? ranked : outfits.filter((o) => o.occasion === occasion);
  // Show For You once it is ranked (a moment after start-up), so it never jumps after appearing.
  const waiting = isForYou && !forYou;
  const occasionOutfits = outfits.filter((o) => o.occasion === occasion);
  const availableCount = occasionOutfits
    .flatMap((o) => o.items)
    .filter((i) => effectiveStatus(i, purchased) === "available").length;
  return (
    <>
      <Header />
      <nav className="occasion-scroll" aria-label="Browse by occasion">
        <div className="occasion-list">
          {occasions.map((o) => (
            <button
              className={occasion === o ? "is-active" : ""}
              type="button"
              key={o}
              onClick={() => {
                // Coming back to For You re-ranks it with the latest likes and saves.
                if (o === "For You" && !isForYou) refreshForYou();
                setOccasion(o);
              }}
            >
              {o}
            </button>
          ))}
        </div>
      </nav>
      <main className="discover-content">
        <section className="editorial">
          <h1>Great outfits deserve a second story.</h1>
          <p>Real wardrobes. Your next favorite find.</p>
        </section>
        {isForYou && signedIn && !waiting && (
          <p className="for-you-note">
            {personalized ? (
              "Picked for you from your likes, saves and styles."
            ) : (
              <>
                Like or save looks, or <a href="#/profile/settings">pick your styles</a>, to
                personalize this feed.
              </>
            )}
          </p>
        )}
        {occasion !== "For You" && (
          <div className="occasion-banner">
            <span>
              {occasionOutfits.length} looks · {availableCount} pieces available
            </span>
            <a href="#/search" onClick={() => applySearch({ filters: { occasion: [occasion] } })}>
              Shop all {occasion} →
            </a>
          </div>
        )}
        {waiting ? (
          <p className="for-you-note" role="status">
            Finding looks for you…
          </p>
        ) : visible.length ? (
          <>
            <Masonry className="masonry masonry-mobile" count={2} list={visible} />
          </>
        ) : (
          <div className="no-results">
            <h2>No {occasion} looks yet.</h2>
            <p>Try another occasion, or list your own outfit for this one.</p>
            <a className="btn btn-primary" href="#/sell">
              Sell a look
            </a>
          </div>
        )}
      </main>
    </>
  );
}
