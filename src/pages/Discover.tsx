import { effectiveStatus, occasions, outfits, photoUrl, type Outfit } from "../data";
import { useStore } from "../store";
import { useAuth } from "../auth";
import { hasSignals, recommend } from "../recommend";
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
  const {
    occasion,
    setOccasion,
    applySearch,
    purchased,
    liked,
    savedOutfits,
    savedItems,
    signedIn,
  } = useStore();
  const { account } = useAuth();
  const forYou = occasion === "For You";
  const signals = {
    liked,
    savedOutfits,
    savedItems,
    stylePrefs: account?.stylePrefs ?? [],
    purchased,
  };
  const personalized = forYou && signedIn && hasSignals(signals);
  const visible = forYou
    ? personalized
      ? recommend(outfits, signals)
      : outfits
    : outfits.filter((o) => o.occasion === occasion);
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
              onClick={() => setOccasion(o)}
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
        {forYou && signedIn && (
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
        {visible.length ? (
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
