import { useMemo, useState } from "react";
import { assetUrl, money, outfits, photoUrl } from "../data";
import { distanceLabel } from "../location";
import { FilterSheet } from "../components/FilterSheet";
import { Header, ItemCrop, SaveButton, StatusBadge } from "../components/ui";
import {
  categories,
  filterCount,
  itemMeta,
  occasionList,
  priceBands,
  runSearch,
  sortLabels,
  styleMap,
  styles,
  type ArrayKey,
  type ItemHit,
  type Sort,
} from "../search";
import { useStore } from "../store";
import { OutfitCard } from "./Discover";
import "../search.css";

const trending = [
  "Wedding guest dresses",
  "Linen blazer",
  "Satin slip dress",
  "Straw tote",
  "Graduation outfit",
  "Leather sandals",
];

export function ItemCard({ hit, extra }: { hit: ItemHit; extra?: React.ReactNode }) {
  const { savedItems, toggleItem } = useStore();
  const { item, outfit, status, miles } = hit;
  const where = outfit.area
    ? miles !== null
      ? `${outfit.area.label} · ${distanceLabel(miles)}`
      : outfit.area.label
    : outfit.location;
  return (
    <article className={`item-card is-${status}`}>
      <div className="item-card-photo">
        <a href={`#/product/${item.id}`} aria-label={`${item.brand} ${item.name}, ${status}`}>
          <ItemCrop outfit={outfit} item={item} className="item-card-image" />
        </a>
        <SaveButton
          saved={savedItems.has(item.id)}
          onToggle={() => toggleItem(item.id)}
          label={item.name}
        />
        {status !== "available" && (
          <span className={`card-status status-${status}`}>
            {status === "sold" ? "Sold" : "Pending"}
          </span>
        )}
      </div>
      <a className="item-card-meta" href={`#/product/${item.id}`}>
        <span className="item-brand">{item.brand}</span>
        <strong>{item.name}</strong>
        <span className="item-meta">
          Size {item.size} · {item.condition}
        </span>
        <span className="item-price">
          <b>{money(item.price)}</b>
          {item.retail > 0 && <s>{money(item.retail)}</s>}
        </span>
        {where && <span className="item-place">{where}</span>}
        <StatusBadge status={status} />
      </a>
      {extra}
    </article>
  );
}

function Landing() {
  const { applySearch, recents, removeRecent, clearRecents, patchSearch } = useStore();
  const run = (q: string) => applySearch({ query: q });

  const occasionTiles = occasionList.map((o) => ({
    label: o,
    outfit: outfits.find((x) => x.occasion === o)!,
    n: outfits.filter((x) => x.occasion === o).length,
  }));
  const used = new Set<string>();
  const styleTiles = styles.map((s) => {
    const outfit =
      outfits.find((x) => (styleMap[x.id] ?? []).includes(s) && !used.has(x.id)) ??
      outfits.find((x) => (styleMap[x.id] ?? []).includes(s))!;
    used.add(outfit.id);
    return {
      label: s,
      outfit,
      n: outfits.filter((x) => (styleMap[x.id] ?? []).includes(s)).length,
    };
  });
  const categoryTiles = categories.map((c) => {
    for (const o of outfits)
      for (const item of o.items)
        if (itemMeta(item).category === c)
          return {
            label: c,
            outfit: o,
            item,
            n: outfits.flatMap((x) => x.items).filter((i) => itemMeta(i).category === c).length,
          };
    throw new Error(c);
  });

  return (
    <div className="landing">
      {recents.length > 0 && (
        <section>
          <div className="section-line">
            <h2>Recent</h2>
            <button type="button" className="text-btn" onClick={clearRecents}>
              Clear
            </button>
          </div>
          <ul className="chips recents">
            {recents.map((r) => (
              <li key={r}>
                <button type="button" onClick={() => run(r)}>
                  {r}
                </button>
                <button
                  type="button"
                  className="chip-x"
                  aria-label={`Remove ${r}`}
                  onClick={() => removeRecent(r)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="section-line">
          <h2>Trending</h2>
        </div>
        <ol className="trending">
          {trending.map((t, n) => (
            <li key={t}>
              <button type="button" onClick={() => run(t)}>
                <span>{n + 1}</span>
                {t}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <div className="section-line">
          <h2>Shop by occasion</h2>
        </div>
        <div className="tile-row">
          {occasionTiles.map((t) => (
            <a
              key={t.label}
              className="tile"
              href="#/search"
              onClick={() => applySearch({ filters: { occasion: [t.label] } })}
            >
              <img src={photoUrl(t.outfit.image)} alt="" />
              <strong>{t.label}</strong>
              <span>{t.n} looks</span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <div className="section-line">
          <h2>Shop by style</h2>
        </div>
        <div className="tile-row">
          {styleTiles.map((t) => (
            <a
              key={t.label}
              className="tile"
              href="#/search"
              onClick={() => applySearch({ filters: { style: [t.label] } })}
            >
              <img src={photoUrl(t.outfit.image)} alt="" />
              <strong>{t.label}</strong>
              <span>{t.n} looks</span>
            </a>
          ))}
        </div>
      </section>

      <section>
        <div className="section-line">
          <h2>Clothing &amp; accessories</h2>
        </div>
        <div className="tile-row">
          {categoryTiles.map((t) => (
            <a
              key={t.label}
              className="tile"
              href="#/search"
              onClick={() => applySearch({ mode: "items", filters: { category: [t.label] } })}
            >
              <ItemCrop
                outfit={t.outfit}
                item={t.item}
                zoom={
                  t.label === "Shoes" || t.label === "Bags" || t.label === "Accessories" ? 3 : 1.8
                }
              />
              <strong>{t.label}</strong>
              <span>{t.n} pieces</span>
            </a>
          ))}
        </div>
      </section>

      <button
        className="btn btn-outline browse-all"
        type="button"
        onClick={() => patchSearch({ showAll: true })}
      >
        Browse all looks
      </button>
    </div>
  );
}

export function Search() {
  const {
    search,
    patchSearch,
    clearFilter,
    resetFilters,
    resetSearch,
    addRecent,
    toggleFilter,
    location,
  } = useStore();
  const [open, setOpen] = useState(false);
  const f = search.filters;
  const n = filterCount(f);
  const active = search.query.trim() !== "" || n > 0 || search.showAll;
  const result = useMemo(() => runSearch(search, location), [search, location]);
  const looksMode = search.mode === "looks";
  const count = looksMode ? result.looks.length : result.items.length;

  type Chip = { key: ArrayKey | "price" | "distance"; value?: string; label: string };
  const chips = (Object.keys(f) as (keyof typeof f)[]).flatMap<Chip>((k) =>
    k === "distance"
      ? f.distance !== null && location.place
        ? [{ key: "distance" as const, label: `Within ${f.distance} mi` }]
        : []
      : k === "price"
        ? f.price
          ? [{ key: "price" as const, label: priceBands.find((b) => b.id === f.price)!.label }]
          : []
        : f[k].map((v) => ({
            key: k,
            value: v,
            label: k === "availability" ? v.charAt(0).toUpperCase() + v.slice(1) : v,
          })),
  );

  return (
    <>
      <Header />
      <main className="detail search-page">
        <form
          className="search-bar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            addRecent(search.query);
            (document.activeElement as HTMLElement)?.blur();
          }}
        >
          <img src={assetUrl("30eb8.svg")} alt="" />
          <input
            type="search"
            value={search.query}
            onChange={(e) => patchSearch({ query: e.target.value })}
            placeholder="Search looks, brands, pieces"
            aria-label="Search OOTDed"
            enterKeyHint="search"
          />
          {search.query && (
            <button
              type="button"
              className="clear-input"
              aria-label="Clear search"
              onClick={() => patchSearch({ query: "" })}
            >
              ×
            </button>
          )}
        </form>

        {!active ? (
          <Landing />
        ) : (
          <section className="results">
            <div className="occasion-list tabs" role="tablist" aria-label="Result type">
              <button
                role="tab"
                aria-selected={looksMode}
                className={looksMode ? "is-active" : ""}
                onClick={() => patchSearch({ mode: "looks" })}
              >
                Looks ({result.looks.length})
              </button>
              <button
                role="tab"
                aria-selected={!looksMode}
                className={!looksMode ? "is-active" : ""}
                onClick={() => patchSearch({ mode: "items" })}
              >
                Items ({result.items.length})
              </button>
            </div>

            <div className="toolbar">
              <button
                type="button"
                className="btn btn-outline filter-btn"
                onClick={() => setOpen(true)}
              >
                Filters{n > 0 ? ` (${n})` : ""}
              </button>
              <button
                type="button"
                aria-pressed={f.availability.includes("available")}
                className={`chip-btn ${f.availability.includes("available") ? "is-on" : ""}`}
                onClick={() => toggleFilter("availability", "available")}
              >
                Available now
              </button>
              <label className="sort">
                <span>Sort</span>
                <select
                  value={search.sort}
                  onChange={(e) => patchSearch({ sort: e.target.value as Sort })}
                >
                  {(Object.keys(sortLabels) as Sort[])
                    .filter((s) => s !== "distance" || location.place)
                    .map((s) => (
                      <option key={s} value={s}>
                        {sortLabels[s]}
                      </option>
                    ))}
                </select>
              </label>
            </div>

            {chips.length > 0 && (
              <div className="active-filters" aria-label="Active filters">
                {chips.map((c) => (
                  <button
                    key={`${c.key}-${c.label}`}
                    type="button"
                    className="chip-btn is-on"
                    onClick={() => clearFilter(c.key, c.value)}
                    aria-label={`Remove filter ${c.label}`}
                  >
                    {c.label} <span aria-hidden>×</span>
                  </button>
                ))}
                <button type="button" className="text-btn" onClick={resetFilters}>
                  Reset all
                </button>
              </div>
            )}

            <p className="result-count" aria-live="polite">
              {count}{" "}
              {looksMode ? (count === 1 ? "look" : "looks") : count === 1 ? "piece" : "pieces"}
              {search.query.trim() && <> for “{search.query.trim()}”</>}
            </p>

            {count === 0 ? (
              <div className="no-results">
                <h2>No matches yet.</h2>
                <p>
                  {n > 0 || search.query
                    ? "Nothing fits every filter. Try removing one or two, or browse everything."
                    : "There are no listings here right now."}
                </p>
                <div className="no-results-actions">
                  {n > 0 && (
                    <button className="btn btn-primary" type="button" onClick={resetFilters}>
                      Reset all filters
                    </button>
                  )}
                  <button className="btn btn-outline" type="button" onClick={resetSearch}>
                    Start a new search
                  </button>
                </div>
              </div>
            ) : looksMode ? (
              <div className="results-masonry">
                {result.looks.map((l) => (
                  <OutfitCard
                    key={l.outfit.id}
                    outfit={l.outfit}
                    note={
                      l.hits.length < l.outfit.items.length
                        ? `${l.hits.length} matching`
                        : undefined
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="product-grid">
                {result.items.map((h) => (
                  <ItemCard key={h.item.id} hit={h} />
                ))}
              </div>
            )}
          </section>
        )}
      </main>
      {open && (
        <FilterSheet
          count={count}
          noun={looksMode ? "looks" : "pieces"}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
