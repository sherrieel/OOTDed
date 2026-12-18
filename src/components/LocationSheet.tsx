import { useState } from "react";
import {
  RADII,
  findPlace,
  locateMe,
  radiusLabel,
  suggestPlaces,
  type LocationPref,
  type Place,
} from "../location";
import { Icon } from "./ui";
import { useDialog } from "./useDialog";

/**
 * Choose a location by city or ZIP code, or (with permission) from the device, snapped to the
 * nearest city. Only a city is ever stored or shown, never coordinates of an exact address.
 *  - With `radius`, it is the browsing location: where to look and how far.
 *  - Without, it picks a listing's approximate area (Sell and Edit listing).
 */
export function LocationSheet({
  title = "Your location",
  intro = "Find pieces near you. Only your city is used, never your exact address.",
  initial,
  withRadius = true,
  onSave,
  onClose,
}: {
  title?: string;
  intro?: string;
  initial: LocationPref;
  withRadius?: boolean;
  onSave: (pref: LocationPref) => void;
  onClose: () => void;
}) {
  const ref = useDialog(onClose);
  const [place, setPlace] = useState<Place | null>(initial.place);
  const [radius, setRadius] = useState<number | null>(initial.radius);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const suggestions = text.trim().length >= 2 ? suggestPlaces(text) : [];

  const pick = (p: Place) => {
    setPlace(p);
    setText("");
    setError(null);
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="sheet location-sheet"
        ref={ref}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>{title}</h2>
        <p className="item-meta">{intro}</p>

        <div className="location-current" aria-live="polite">
          <Icon.Pin />
          <span>
            {place ? (
              <>
                <strong>{place.label}</strong>
                {withRadius && ` · ${radiusLabel(radius)}`}
              </>
            ) : (
              "No location set"
            )}
          </span>
          {place && withRadius && (
            <button type="button" className="text-btn" onClick={() => setPlace(null)}>
              Clear
            </button>
          )}
        </div>

        <form
          className="location-search"
          onSubmit={(e) => {
            e.preventDefault();
            const found = findPlace(text);
            if (found) pick(found);
            else
              setError(
                "We couldn’t find that place. Try a nearby city (e.g. “Ann Arbor, MI”) or a 5-digit ZIP code.",
              );
          }}
        >
          <label className="field">
            <span className="field-label">City or ZIP code</span>
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Ann Arbor, MI or 48104"
              autoComplete="off"
              aria-invalid={error ? true : undefined}
              maxLength={60}
            />
          </label>
          <button type="submit" className="btn btn-outline" disabled={!text.trim()}>
            Set
          </button>
        </form>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {suggestions.length > 0 && (
          <ul className="location-suggestions" aria-label="Suggestions">
            {suggestions.map((s) => (
              <li key={s.label}>
                <button type="button" onClick={() => pick(s)}>
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          className="text-btn left locate-me"
          disabled={locating}
          onClick={async () => {
            setLocating(true);
            setError(null);
            try {
              const { place: p, miles } = await locateMe();
              pick(p);
              if (miles > 60)
                setError(
                  `The closest city we know is ${p.label} (${Math.round(miles)} mi away). You can type your city instead.`,
                );
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setLocating(false);
            }
          }}
        >
          <Icon.Pin /> {locating ? "Finding your city…" : "Use My Current Location"}
        </button>

        {withRadius && (
          <fieldset className="filter-group">
            <legend>Distance</legend>
            <div className="filter-options">
              {[...RADII, null].map((r) => (
                <button
                  key={r ?? "all"}
                  type="button"
                  aria-pressed={radius === r}
                  className={`chip-btn ${radius === r ? "is-on" : ""}`}
                  onClick={() => setRadius(r)}
                >
                  {r === null ? "All locations" : `${r} mi`}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <button
          type="button"
          className="btn btn-primary"
          disabled={!withRadius && !place}
          onClick={() => {
            onSave({ place, radius });
            onClose();
          }}
        >
          {withRadius ? "Show listings" : "Use this location"}
        </button>
      </div>
    </div>
  );
}
