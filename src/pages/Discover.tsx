import { useState } from "react";
import { occasions, outfits, photoUrl, type Outfit } from "../data";
import { distanceTo, placeLine, radiusLabel, withinRadius } from "../location";
import { useStore } from "../store";
import { Header, Icon, LikeButton, SaveButton } from "../components/ui";
import { LocationSheet } from "../components/LocationSheet";

const ASSET = `${import.meta.env.BASE_URL}assets`;

export function OutfitCard({ outfit, note }: { outfit: Outfit; note?: string }) {
  const { savedOutfits, toggleOutfit, location } = useStore();
  const total = outfit.items.length;
  const left = outfit.items.filter((i) => i.status === "available").length;
  const allSold = outfit.items.every((i) => i.status === "sold");
  const where = placeLine(location.place, outfit.area) ?? outfit.location;
  const countLabel =
    left === 0
      ? allSold
        ? "Sold out"
        : "Pending"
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
          {where && <span className="outfit-place">{where}</span>}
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
    signedIn,
    forYou,
    refreshForYou,
    location,
    setLocation,
  } = useStore();
  const [picking, setPicking] = useState(false);
  const isForYou = occasion === "For You";
  const isNearby = occasion === "Nearby";
  // For You keeps the order it was ranked in for this visit: saving, liking or adding to a
  // moodboard never reshuffles the feed under the person. Looks published meanwhile go first.
  const ranked = forYou
    ? [
        ...outfits.filter((o) => !forYou.order.includes(o.id)),
        ...forYou.order.flatMap((id) => outfits.find((o) => o.id === id) ?? []),
      ]
    : outfits;
  const personalized = isForYou && signedIn && !!forYou?.personalized;
  // Nearby: looks with something still for sale inside the radius, closest first.
  const nearby = location.place
    ? outfits
        .filter((o) => !o.mine && o.items.some((i) => i.status !== "sold"))
        .filter((o) => withinRadius(location, o.area))
        .sort(
          (a, b) =>
            (distanceTo(location.place, a.area) ?? Infinity) -
            (distanceTo(location.place, b.area) ?? Infinity),
        )
    : [];
  const visible = isForYou
    ? ranked
    : isNearby
      ? nearby
      : outfits.filter((o) => o.occasion === occasion);
  // Show For You once it is ranked (a moment after start-up), so it never jumps after appearing.
  const waiting = isForYou && !forYou;
  const occasionOutfits = outfits.filter((o) => o.occasion === occasion);
  const availableCount = (isNearby ? nearby : occasionOutfits)
    .flatMap((o) => o.items)
    .filter((i) => i.status === "available").length;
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
      <div className="location-bar">
        <Icon.Pin />
        <span>
          {location.place ? (
            <>
              <strong>{location.place.label}</strong> · {radiusLabel(location.radius)}
            </>
          ) : (
            "Set your location to see pieces near you"
          )}
        </span>
        <button type="button" className="text-btn" onClick={() => setPicking(true)}>
          {location.place ? "Change" : "Set location"}
        </button>
      </div>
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
        {isNearby && location.place && (
          <div className="occasion-banner">
            <span>
              {nearby.length} looks · {availableCount} pieces available
            </span>
            <a
              href="#/search"
              onClick={() =>
                applySearch({
                  sort: "distance",
                  mode: "items",
                  showAll: true,
                  filters: { distance: location.radius },
                })
              }
            >
              Shop nearby pieces →
            </a>
          </div>
        )}
        {isNearby && !location.place ? (
          <div className="no-results">
            <h2>What’s near you?</h2>
            <p>
              Enter your city or ZIP code to see pieces you could pick up locally. We only use your
              city, never your exact address.
            </p>
            <button className="btn btn-primary" type="button" onClick={() => setPicking(true)}>
              Set your location
            </button>
          </div>
        ) : null}
        {!isForYou && !isNearby && (
          <div className="occasion-banner">
            <span>
              {occasionOutfits.length} looks · {availableCount} pieces available
            </span>
            <a href="#/search" onClick={() => applySearch({ filters: { occasion: [occasion] } })}>
              Shop all {occasion} →
            </a>
          </div>
        )}
        {isNearby && !location.place ? null : waiting ? (
          <p className="for-you-note" role="status">
            Finding looks for you…
          </p>
        ) : visible.length ? (
          <>
            <Masonry className="masonry masonry-mobile" count={2} list={visible} />
          </>
        ) : (
          <div className="no-results">
            {isNearby ? (
              <>
                <h2>Nothing nearby yet.</h2>
                <p>
                  No listings {location.radius === null ? "" : `within ${location.radius} mi of `}
                  {location.place?.label}. Try a wider distance.
                </p>
                <button className="btn btn-primary" type="button" onClick={() => setPicking(true)}>
                  Change distance
                </button>
              </>
            ) : (
              <>
                <h2>No {occasion} looks yet.</h2>
                <p>Try another occasion, or list your own outfit for this one.</p>
                <a className="btn btn-primary" href="#/sell">
                  Sell a look
                </a>
              </>
            )}
          </div>
        )}
      </main>
      {picking && (
        <LocationSheet
          initial={location}
          onSave={(pref) => {
            setLocation(pref);
            if (pref.place) setOccasion("Nearby");
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}
