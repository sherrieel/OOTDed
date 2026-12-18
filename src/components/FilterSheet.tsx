import { useStore } from "../store";
import {
  availabilityOptions,
  getBrands,
  categories,
  colors,
  colorSwatch,
  conditions,
  filterCount,
  occasionList,
  priceBands,
  sizes,
  styles,
  type ArrayKey,
} from "../search";
import { RADII } from "../location";
import { Icon } from "./ui";
import { useDialog } from "./useDialog";

const plain = (list: string[]) => list.map((v) => ({ value: v, label: v }));

const buildSections = (): {
  key: ArrayKey | "price";
  title: string;
  options: { value: string; label: string }[];
}[] => [
  { key: "occasion", title: "Occasion", options: plain(occasionList) },
  { key: "category", title: "Category", options: plain(categories) },
  { key: "style", title: "Style", options: plain(styles) },
  { key: "size", title: "Size", options: plain(sizes) },
  { key: "brand", title: "Brand", options: plain(getBrands()) },
  {
    key: "price",
    title: "Price",
    options: priceBands.map((b) => ({ value: b.id, label: b.label })),
  },
  { key: "color", title: "Color", options: plain(colors) },
  { key: "condition", title: "Condition", options: plain(conditions) },
  { key: "availability", title: "Availability", options: availabilityOptions },
];

export function FilterSheet({
  count,
  noun,
  onClose,
}: {
  count: number;
  noun: string;
  onClose: () => void;
}) {
  const { search, toggleFilter, setPrice, setDistance, resetFilters, location } = useStore();
  const f = search.filters;
  const ref = useDialog(onClose);
  const sections = buildSections();

  return (
    <div
      className="sheet-backdrop drawer"
      role="dialog"
      aria-modal="true"
      aria-label="Filters"
      onClick={onClose}
    >
      <div
        className="sheet filter-sheet"
        ref={ref}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="filter-head">
          <h2>Filters</h2>
          <button
            className="sheet-close"
            type="button"
            onClick={onClose}
            aria-label="Close filters"
          >
            <Icon.Close />
          </button>
        </div>
        <div className="filter-body">
          <fieldset className="filter-group">
            <legend>Distance</legend>
            <p className="item-meta">
              {location.place
                ? `From ${location.place.label}`
                : "Set your location on Discover to filter by distance."}
            </p>
            <div className="filter-options">
              {[null, ...RADII].map((r) => {
                const on = f.distance === r;
                return (
                  <button
                    key={r ?? "any"}
                    type="button"
                    aria-pressed={on}
                    disabled={!location.place && r !== null}
                    className={`chip-btn ${on ? "is-on" : ""}`}
                    onClick={() => setDistance(r)}
                  >
                    {r === null ? "Any distance" : `Within ${r} mi`}
                  </button>
                );
              })}
            </div>
          </fieldset>
          {sections.map((sec) => (
            <fieldset className="filter-group" key={sec.key}>
              <legend>{sec.title}</legend>
              <div className="filter-options">
                {sec.options.map((o) => {
                  const on =
                    sec.key === "price" ? f.price === o.value : f[sec.key].includes(o.value);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      className={`chip-btn ${on ? "is-on" : ""}`}
                      onClick={() =>
                        sec.key === "price" ? setPrice(o.value) : toggleFilter(sec.key, o.value)
                      }
                    >
                      {sec.key === "color" && (
                        <i
                          className="swatch"
                          style={{ background: colorSwatch[o.value] }}
                          aria-hidden
                        />
                      )}
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
        <div className="filter-foot">
          <button
            className="btn btn-outline"
            type="button"
            onClick={resetFilters}
            disabled={filterCount(f) === 0}
          >
            Reset all
          </button>
          <button className="btn btn-primary" type="button" onClick={onClose}>
            Show {count} {noun}
          </button>
        </div>
      </div>
    </div>
  );
}
