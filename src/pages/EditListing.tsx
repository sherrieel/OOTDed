import { useState, type FormEvent } from "react";
import { itemById, photoUrl, statusLabel, type Status } from "../data";
import { findPlace, type Place } from "../location";
import { CONDITIONS, fileToProductPhoto, parsePrice } from "../sell";
import { Header, Icon } from "../components/ui";
import { LocationSheet } from "../components/LocationSheet";
import { useStore } from "../store";
import { NotFound } from "./OutfitDetail";
import "../sell.css";

/**
 * A seller edits one of their pieces (details, asking price, photos), its look's location and
 * pickup/shipping options, changes its status, or removes it.
 */
export function EditListing({ id }: { id: string }) {
  const found = itemById(id);
  const { saveListing, removeListing, setItemStatus } = useStore();
  const item = found?.item;
  const outfit = found?.outfit;
  const [form, setForm] = useState(() => ({
    name: item?.name ?? "",
    brand: item?.brand ?? "",
    size: item?.size ?? "",
    condition: item?.condition ?? "",
    price: item ? String(item.price) : "",
    retail: item && item.retail > 0 ? String(item.retail) : "",
    desc: item?.desc ?? "",
    measure: item?.measure === "Not provided" ? "" : (item?.measure ?? ""),
    flaws: item?.flaws ?? "",
    photos: item?.photos ?? [],
    negotiable: !!item?.negotiable,
    area: (outfit?.area ?? findPlace(outfit?.location ?? "")) as Place | null,
    pickup: outfit?.pickup ?? true,
    shipping: outfit?.shipping ?? true,
  }));
  const [picking, setPicking] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!found || !item) return <NotFound />;
  if (!found.outfit.mine)
    return (
      <>
        <Header title="Edit listing" />
        <main className="detail narrow">
          <div className="no-results">
            <h2>Only the seller can edit this listing.</h2>
          </div>
        </main>
      </>
    );

  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setResult(null);
  };

  async function save(e: FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!form.name.trim()) found.name = "Enter a title.";
    if (!form.brand.trim()) found.brand = "Enter a brand, or “Unbranded”.";
    if (!form.size.trim()) found.size = "Enter a size.";
    if (!form.condition) found.condition = "Choose a condition.";
    if (parsePrice(form.price) <= 0) found.price = "Enter a price above $0.";
    if (!form.area) found.area = "Choose the city where the piece is.";
    if (!form.pickup && !form.shipping) found.delivery = "Choose local pickup, shipping or both.";
    setErrors(found);
    if (Object.keys(found).length) {
      setResult({ ok: false, text: "Check the highlighted fields." });
      return;
    }
    setBusy(true);
    const error = await saveListing(id, {
      name: form.name,
      brand: form.brand,
      size: form.size,
      condition: form.condition,
      price: parsePrice(form.price),
      retail: parsePrice(form.retail),
      desc: form.desc,
      measure: form.measure || "Not provided",
      flaws: form.flaws || "No flaws noted.",
      photos: form.photos,
      negotiable: form.negotiable,
      area: form.area!,
      pickup: form.pickup,
      shipping: form.shipping,
    });
    setBusy(false);
    setResult(error ? { ok: false, text: error } : { ok: true, text: "Your listing is updated." });
  }

  async function remove() {
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy(true);
    const error = await removeListing(id);
    setBusy(false);
    if (error) setResult({ ok: false, text: error });
    else window.location.hash = "#/profile/listings";
  }

  const err = (k: string) => (errors[k] ? <span className="field-error">{errors[k]}</span> : null);
  const lastPiece = found.outfit.items.length <= 1;

  return (
    <>
      <Header title="Edit listing" />
      <main className="detail narrow edit-listing">
        <h1 className="page-title">{item.name}</h1>
        <fieldset className="field status-field">
          <legend className="field-label">Status</legend>
          <div className="status-picker" role="radiogroup" aria-label="Listing status">
            {(["available", "pending", "sold"] as Status[]).map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={item.status === st}
                className={`chip-btn ${item.status === st ? "is-on" : ""}`}
                onClick={() => setItemStatus(item.id, st)}
              >
                {statusLabel[st]}
              </button>
            ))}
          </div>
          <p className="field-hint">
            Mark it Pending while you arrange a handover, and Sold once it’s gone. Changes save
            right away.
          </p>
        </fieldset>
        <form className="form" noValidate onSubmit={save}>
          <label className="field">
            <span className="field-label">Title</span>
            <input
              value={form.name}
              maxLength={80}
              aria-invalid={!!errors.name}
              onChange={(e) => set({ name: e.target.value })}
            />
            {err("name")}
          </label>
          <div className="two">
            <label className="field">
              <span className="field-label">Brand</span>
              <input
                value={form.brand}
                maxLength={60}
                aria-invalid={!!errors.brand}
                onChange={(e) => set({ brand: e.target.value })}
              />
              {err("brand")}
            </label>
            <label className="field">
              <span className="field-label">Size</span>
              <input
                value={form.size}
                maxLength={30}
                aria-invalid={!!errors.size}
                onChange={(e) => set({ size: e.target.value })}
              />
              {err("size")}
            </label>
          </div>
          <label className="field">
            <span className="field-label">Condition</span>
            <select
              value={form.condition}
              aria-invalid={!!errors.condition}
              onChange={(e) => set({ condition: e.target.value })}
            >
              <option value="">Choose…</option>
              {CONDITIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value} · {c.hint}
                </option>
              ))}
            </select>
            {err("condition")}
          </label>
          <div className="two">
            <label className="field">
              <span className="field-label">Asking price</span>
              <span className="money-input">
                <i>$</i>
                <input
                  inputMode="decimal"
                  value={form.price}
                  aria-invalid={!!errors.price}
                  onChange={(e) => set({ price: e.target.value.replace(/[^0-9.]/g, "") })}
                />
              </span>
              {err("price")}
            </label>
            <label className="field">
              <span className="field-label">Original price (optional)</span>
              <span className="money-input">
                <i>$</i>
                <input
                  inputMode="decimal"
                  value={form.retail}
                  onChange={(e) => set({ retail: e.target.value.replace(/[^0-9.]/g, "") })}
                />
              </span>
            </label>
          </div>
          <button
            type="button"
            className="inline-check"
            role="checkbox"
            aria-checked={form.negotiable}
            onClick={() => set({ negotiable: !form.negotiable })}
          >
            <span className="check">{form.negotiable && <Icon.Check />}</span>
            Price is negotiable (open to offers)
          </button>
          <fieldset className="handover-options">
            <legend className="field-label">Location and handover (whole look)</legend>
            <div className="location-current">
              <Icon.Pin />
              <span>
                {form.area ? <strong>{form.area.label}</strong> : "Choose a city or ZIP code"}
              </span>
              <button type="button" className="text-btn" onClick={() => setPicking(true)}>
                Change
              </button>
            </div>
            {err("area")}
            <button
              type="button"
              className="inline-check"
              role="checkbox"
              aria-checked={form.pickup}
              onClick={() => set({ pickup: !form.pickup })}
            >
              <span className="check">{form.pickup && <Icon.Check />}</span>
              Local pickup
            </button>
            <button
              type="button"
              className="inline-check"
              role="checkbox"
              aria-checked={form.shipping}
              onClick={() => set({ shipping: !form.shipping })}
            >
              <span className="check">{form.shipping && <Icon.Check />}</span>
              Shipping, arranged with the buyer
            </button>
            {err("delivery")}
          </fieldset>
          <label className="field">
            <span className="field-label">Description</span>
            <textarea
              rows={3}
              maxLength={1000}
              value={form.desc}
              onChange={(e) => set({ desc: e.target.value })}
            />
          </label>
          <label className="field">
            <span className="field-label">Measurements (optional)</span>
            <input value={form.measure} onChange={(e) => set({ measure: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Flaws or signs of wear</span>
            <textarea
              rows={2}
              value={form.flaws}
              onChange={(e) => set({ flaws: e.target.value })}
            />
          </label>

          <fieldset className="field">
            <legend className="field-label">Photos of the piece</legend>
            {form.photos.length === 0 && (
              <p className="field-hint">
                No photos yet: shoppers see a close-up from your outfit photo.
              </p>
            )}
            <div className="photo-grid">
              {form.photos.map((p, n) => (
                <div key={p.slice(-40) + n} className="photo-thumb">
                  <img src={photoUrl(p)} alt={`Photo ${n + 1}`} />
                  <button
                    type="button"
                    aria-label={`Remove photo ${n + 1}`}
                    onClick={() => set({ photos: form.photos.filter((_, k) => k !== n) })}
                  >
                    ×
                  </button>
                </div>
              ))}
              {form.photos.length < 6 && (
                <label className="photo-add">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={async (e) => {
                      const files = [...(e.target.files ?? [])];
                      e.target.value = "";
                      const added = await Promise.all(
                        files.map((f) => fileToProductPhoto(f).catch(() => null)),
                      );
                      set({
                        photos: [...form.photos, ...added.filter((x): x is string => !!x)].slice(
                          0,
                          6,
                        ),
                      });
                    }}
                  />
                  <span>+</span>
                  Add photo
                </label>
              )}
            </div>
          </fieldset>

          {result && (
            <div
              className={`notice ${result.ok ? "" : "error"}`}
              role={result.ok ? "status" : "alert"}
            >
              <strong>{result.ok ? "Saved" : "Couldn’t save"}</strong>
              <p>{result.text}</p>
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </button>
          <a className="btn btn-outline" href="#/profile/listings">
            Back to your listings
          </a>

          <h2 className="form-h">Remove listing</h2>
          <p className="field-hint">
            {lastPiece
              ? "This is the only piece in its look, so the whole look is removed too. This can’t be undone."
              : "Only this piece is removed; the rest of the look stays. This can’t be undone."}
          </p>
          <button
            type="button"
            className="btn btn-outline"
            disabled={busy}
            onClick={() => void remove()}
          >
            {confirmDelete
              ? "Tap again to remove for good"
              : lastPiece
                ? "Remove this look"
                : "Remove this piece"}
          </button>
        </form>
      </main>
      {picking && (
        <LocationSheet
          title="Listing location"
          intro="Choose the city buyers will see. Your exact address is never shown."
          withRadius={false}
          initial={{ place: form.area, radius: null }}
          onSave={(pref) => set({ area: pref.place })}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}
