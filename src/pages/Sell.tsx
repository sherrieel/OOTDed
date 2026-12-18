import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { assetUrl, cropStyle, deliveryLabel, photoUrl } from "../data";
import { findPlace } from "../location";
import { LocationSheet } from "../components/LocationSheet";
import { Header, Icon } from "../components/ui";
import { getBrands } from "../search";
import {
  CATEGORIES,
  CONDITIONS,
  FLAW_TYPES,
  OCCASION_OPTIONS,
  SAMPLES,
  SIZE_QUICK,
  STEPS,
  blankItem,
  buildOutfit,
  conditionDone,
  cropAround,
  defaultSpots,
  detailsDone,
  detectItems,
  fileToOutfitPhoto,
  fileToProductPhoto,
  flawText,
  loadImage,
  parsePrice,
  priceDone,
  sampleColor,
  selected,
  similarRange,
  stepValid,
  suggestDesc,
  suggestTitle,
  type Draft,
  type DraftItem,
} from "../sell";
import { colorSwatch, colors } from "../search";
import { useStore, type Profile } from "../store";
import { publicLocation } from "../api/profile";
import { publishListing } from "../api/listings";
import { useAuth } from "../auth";
import "../sell.css";

const usd = (n: number) => `$${n.toFixed(2)}`;
const clamp = (n: number) => Math.min(97, Math.max(3, n));

interface Ctx {
  d: Draft;
  patch: (p: Partial<Draft>) => void;
  update: (id: string, p: Partial<DraftItem>) => void;
  go: (step: number) => void;
}

/* ---------- Small shared pieces ---------- */

function Field({
  label,
  hint,
  badge,
  children,
}: {
  label: string;
  hint?: string;
  badge?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {badge && <em className="ai-badge">AI suggested</em>}
      </span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function AiNotice({ children }: { children: ReactNode }) {
  return (
    <div className="ai-notice" role="note">
      <em className="ai-badge">AI</em>
      <p>{children}</p>
    </div>
  );
}

function ItemTabs({
  items,
  active,
  onPick,
  done,
}: {
  items: DraftItem[];
  active: string;
  onPick: (id: string) => void;
  done: (i: DraftItem) => boolean;
}) {
  if (items.length < 2) return null;
  return (
    <div className="item-tabs" role="tablist" aria-label="Pieces">
      {items.map((i, n) => (
        <button
          key={i.id}
          role="tab"
          aria-selected={active === i.id}
          className={active === i.id ? "is-active" : ""}
          onClick={() => onPick(i.id)}
        >
          {done(i) && <Icon.Check />}
          {n + 1} · {i.title || i.category}
        </button>
      ))}
    </div>
  );
}

function Crop({ d, i, className = "" }: { d: Draft; i: DraftItem; className?: string }) {
  const style =
    d.mode === "products"
      ? {
          backgroundImage: `url("${i.photo}")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }
      : cropStyle(
          d.outfitPhoto!,
          i.x,
          i.y,
          ["Bags", "Shoes", "Accessories"].includes(i.category) ? 3.2 : 2,
        );
  return <div className={`item-crop ${className}`} style={style} role="img" aria-label={i.title} />;
}

function useActive(items: DraftItem[]) {
  const [id, setId] = useState(items[0]?.id ?? "");
  const current = items.find((i) => i.id === id) ?? items[0];
  return [current, setId] as const;
}

/* ---------- Step 1: photos ---------- */

function PhotosStep({ d, patch, setDraft }: Ctx & { setDraft: (fn: (d: Draft) => Draft) => void }) {
  const [busy, setBusy] = useState(false);

  async function onOutfit(files: FileList | null) {
    if (!files?.[0]) return;
    setBusy(true);
    const photo = await fileToOutfitPhoto(files[0]);
    patch({ outfitPhoto: photo, isSample: false, items: [], scanned: false, scanning: false });
    setBusy(false);
  }
  async function onProducts(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const added: DraftItem[] = [];
    for (const f of Array.from(files).slice(0, 6)) {
      const photo = await fileToProductPhoto(f);
      const img = await loadImage(photo);
      added.push(
        blankItem({ source: "photo", category: "Tops", color: sampleColor(img, 50, 50), photo }),
      );
    }
    setDraft((x) => ({ ...x, items: [...x.items, ...added].slice(0, 6) }));
    setBusy(false);
  }
  async function sampleProducts() {
    setBusy(true);
    const defs = [
      { src: assetUrl("f1531.png"), x: 55, y: 50, z: 2, category: "Dresses" },
      { src: assetUrl("f1531.png"), x: 36, y: 48, z: 3.2, category: "Bags" },
      { src: assetUrl("0e2bb.png"), x: 57, y: 40, z: 2, category: "Outerwear" },
    ];
    const added: DraftItem[] = [];
    for (const s of defs) {
      const photo = await cropAround(s.src, s.x, s.y, s.z);
      const img = await loadImage(photo);
      added.push(
        blankItem({
          source: "photo",
          category: s.category,
          color: sampleColor(img, 50, 50),
          photo,
        }),
      );
    }
    setDraft((x) => ({ ...x, items: added }));
    setBusy(false);
  }

  const setMode = (mode: Draft["mode"]) =>
    mode !== d.mode &&
    patch({ mode, outfitPhoto: null, items: [], scanned: false, scanning: false, isSample: false });

  return (
    <>
      <h1 className="sell-title">Turn your outfit into listings.</h1>
      <p className="sell-sub">
        Start with a photo. We will help you find the pieces. It only takes a few minutes.
      </p>

      <div className="occasion-list tabs" role="tablist" aria-label="Photo type">
        <button
          role="tab"
          aria-selected={d.mode === "outfit"}
          className={d.mode === "outfit" ? "is-active" : ""}
          onClick={() => setMode("outfit")}
        >
          Outfit photo
        </button>
        <button
          role="tab"
          aria-selected={d.mode === "products"}
          className={d.mode === "products" ? "is-active" : ""}
          onClick={() => setMode("products")}
        >
          Product photos
        </button>
      </div>

      {d.mode === "outfit" ? (
        d.outfitPhoto ? (
          <div className="photo-picked">
            <img src={photoUrl(d.outfitPhoto)} alt="Your outfit" />
            <div>
              <strong>{d.isSample ? "Sample photo" : "Photo added"}</strong>
              <p className="field-hint">Next, we will look for individual pieces you can sell.</p>
              <button
                className="text-btn"
                type="button"
                onClick={() =>
                  patch({ outfitPhoto: null, items: [], scanned: false, isSample: false })
                }
              >
                Choose a different photo
              </button>
            </div>
          </div>
        ) : (
          <>
            <label className="dropzone">
              <input type="file" accept="image/*" onChange={(e) => onOutfit(e.target.files)} />
              <span className="drop-plus">+</span>
              <strong>{busy ? "Preparing photo…" : "Upload an outfit photo"}</strong>
              <span>A full-length photo works best. JPG or PNG.</span>
            </label>
            <div className="section-line samples-head">
              <h2>Or try a sample</h2>
            </div>
            <div className="samples">
              {SAMPLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="sample"
                  onClick={() =>
                    patch({
                      outfitPhoto: assetUrl(s.image),
                      isSample: true,
                      items: [],
                      scanned: false,
                    })
                  }
                >
                  <img src={assetUrl(s.image)} alt="" />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </>
        )
      ) : (
        <>
          <label className="dropzone">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => onProducts(e.target.files)}
            />
            <span className="drop-plus">+</span>
            <strong>{busy ? "Preparing photos…" : "Upload product photos"}</strong>
            <span>One clear photo per piece, up to 6.</span>
          </label>
          {d.items.length > 0 && (
            <div className="photo-grid">
              {d.items.map((i) => (
                <div key={i.id} className="photo-thumb">
                  <img src={i.photo} alt="" />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() =>
                      setDraft((x) => ({ ...x, items: x.items.filter((y) => y.id !== i.id) }))
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
          {d.items.length === 0 && (
            <button
              className="btn btn-outline"
              type="button"
              onClick={sampleProducts}
              disabled={busy}
            >
              Use sample product photos
            </button>
          )}
        </>
      )}
    </>
  );
}

/* ---------- Step 2: select pieces ---------- */

function EditTag({
  i,
  n,
  wrap,
  update,
}: {
  i: DraftItem;
  n: number;
  wrap: React.RefObject<HTMLDivElement | null>;
  update: Ctx["update"];
}) {
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const s = drag.current;
    if (!s || !wrap.current) return;
    if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 4) s.moved = true;
    if (s.moved) {
      const r = wrap.current.getBoundingClientRect();
      update(i.id, {
        x: clamp(((e.clientX - r.left) / r.width) * 100),
        y: clamp(((e.clientY - r.top) / r.height) * 100),
      });
    }
  };
  const up = () => {
    if (drag.current && !drag.current.moved) update(i.id, { selected: !i.selected });
    drag.current = null;
  };
  const key = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = 2;
    const moves: Record<string, Partial<DraftItem>> = {
      ArrowLeft: { x: clamp(i.x - step) },
      ArrowRight: { x: clamp(i.x + step) },
      ArrowUp: { y: clamp(i.y - step) },
      ArrowDown: { y: clamp(i.y + step) },
    };
    if (moves[e.key]) {
      e.preventDefault();
      update(i.id, moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      update(i.id, { selected: !i.selected });
    }
  };
  return (
    <button
      type="button"
      className={`edit-tag ${i.selected ? "is-on" : ""}`}
      style={{ left: `${i.x}%`, top: `${i.y}%`, animationDelay: `${n * 220}ms` }}
      aria-pressed={i.selected}
      aria-label={`${i.title}, tag ${n + 1}. ${i.selected ? "Selling" : "Not selling"}. Drag or use arrow keys to move.`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={key}
    >
      {n + 1}
    </button>
  );
}

function PiecesStep({
  d,
  patch,
  update,
  setDraft,
}: Ctx & { setDraft: (fn: (d: Draft) => Draft) => void }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Simulated AI pass: runs once per photo.
  useEffect(() => {
    if (d.mode !== "outfit" || d.scanned || !d.outfitPhoto) return;
    const photo = d.outfitPhoto;
    patch({ scanning: true });
    const t = setTimeout(async () => {
      const sample = SAMPLES.find((s) => photo.endsWith(s.image));
      const items = await detectItems(photo, sample?.detections ?? defaultSpots);
      setDraft((x) =>
        x.outfitPhoto === photo ? { ...x, items, scanning: false, scanned: true } : x,
      );
    }, 1900);
    return () => {
      clearTimeout(t);
      setDraft((x) => (x.scanned ? x : { ...x, scanning: false }));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.outfitPhoto, d.scanned, d.mode]);

  function addTag(e: React.MouseEvent<HTMLDivElement>) {
    if (d.scanning || d.items.length >= 8 || !wrap.current || !imgRef.current) return;
    const r = wrap.current.getBoundingClientRect();
    const x = clamp(((e.clientX - r.left) / r.width) * 100);
    const y = clamp(((e.clientY - r.top) / r.height) * 100);
    setDraft((s) => ({
      ...s,
      items: [
        ...s.items,
        blankItem({ x, y, category: "Accessories", color: sampleColor(imgRef.current!, x, y) }),
      ],
    }));
  }

  const chosen = selected(d).length;
  const list = (
    <div className="piece-list">
      <div className="section-head">
        <h2>{d.mode === "outfit" ? "Pieces we found" : "Your pieces"}</h2>
        <span className="item-meta">
          {chosen} of {d.items.length} selected to sell
        </span>
      </div>
      {d.mode === "outfit" && (
        <AiNotice>
          These pieces were found automatically and may be wrong. Drag a dot onto the right item, or
          tap the photo to add one we missed.
        </AiNotice>
      )}
      {d.items.map((i, n) => (
        <div key={i.id} className={`piece-row ${i.selected ? "is-on" : ""}`}>
          <button
            type="button"
            className="check"
            role="checkbox"
            aria-checked={i.selected}
            aria-label={`Sell ${i.title}`}
            onClick={() => update(i.id, { selected: !i.selected })}
          >
            {i.selected && <Icon.Check />}
          </button>
          <Crop d={d} i={i} className="piece-thumb" />
          <div className="piece-body">
            <strong>
              {d.mode === "outfit" ? `${n + 1}. ` : ""}
              {i.title}
            </strong>
            <select
              value={i.category}
              aria-label="Category"
              onChange={(e) => update(i.id, { category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="chip-x"
            aria-label={`Remove ${i.title}`}
            onClick={() => setDraft((x) => ({ ...x, items: x.items.filter((y) => y.id !== i.id) }))}
          >
            ×
          </button>
        </div>
      ))}
      {d.mode === "outfit" && !d.scanning && d.items.length === 0 && (
        <p className="field-hint">No pieces yet. Tap the photo to add a tag.</p>
      )}

      {d.mode === "outfit" && (
        <div className="about-look">
          <div className="section-head">
            <h2>About this look</h2>
          </div>
          <p className="field-label">Occasion</p>
          <div className="filter-options">
            {OCCASION_OPTIONS.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={d.occasion === o}
                className={`chip-btn ${d.occasion === o ? "is-on" : ""}`}
                onClick={() => patch({ occasion: o })}
              >
                {o}
              </button>
            ))}
          </div>
          <Field label="Caption (optional)" hint="A line about the day you wore it.">
            <textarea
              rows={2}
              maxLength={140}
              value={d.caption}
              placeholder="Wore this to…"
              onChange={(e) => patch({ caption: e.target.value })}
            />
          </Field>
        </div>
      )}
      {d.mode === "products" && (
        <div className="about-look">
          <p className="field-label">Occasion (optional)</p>
          <div className="filter-options">
            {OCCASION_OPTIONS.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={d.occasion === o}
                className={`chip-btn ${d.occasion === o ? "is-on" : ""}`}
                onClick={() => patch({ occasion: d.occasion === o ? "" : o })}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  if (d.mode === "products") return list;
  return (
    <div className="pieces-layout">
      <div className="edit-photo-col">
        <div className="edit-photo" ref={wrap} onClick={addTag}>
          <img ref={imgRef} src={photoUrl(d.outfitPhoto!)} alt="Your outfit" draggable={false} />
          {d.scanning && (
            <>
              <div className="scan-veil" />
              <div className="scan-line" />
              <span className="scan-pill">Finding pieces…</span>
            </>
          )}
          {!d.scanning &&
            d.items.map((i, n) => <EditTag key={i.id} i={i} n={n} wrap={wrap} update={update} />)}
        </div>
        <p className="tag-hint">
          Tap a dot to include or skip a piece. Drag to move it. Tap the photo to add a tag.
        </p>
      </div>
      {list}
    </div>
  );
}

/* ---------- Step 3: details ---------- */

function DetailsStep({ d, update }: Ctx) {
  const items = selected(d);
  const [i, pick] = useActive(items);
  if (!i) return null;
  const desc = i.descTouched ? i.desc : suggestDesc(i.category, i.color, d.occasion);
  return (
    <>
      <h1 className="sell-title">Review the details.</h1>
      <ItemTabs items={items} active={i.id} onPick={pick} done={detailsDone} />
      <AiNotice>
        We drafted the title, category, color and description from your photo. They can be wrong, so
        please review them. We never guess brand, size, condition, measurements or price. Those come
        from you.
      </AiNotice>
      <div className="form">
        <Field label="Title" badge>
          <input
            value={i.title}
            maxLength={60}
            onChange={(e) => update(i.id, { title: e.target.value, titleTouched: true })}
          />
        </Field>
        <div className="two">
          <Field label="Category" badge>
            <select value={i.category} onChange={(e) => update(i.id, { category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Color" badge>
            <span className="color-select">
              <i className="swatch" style={{ background: colorSwatch[i.color] }} aria-hidden />
              <select value={i.color} onChange={(e) => update(i.id, { color: e.target.value })}>
                {colors.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </span>
          </Field>
        </div>
        <Field label="Description" badge hint="Add fabric, fit and anything buyers should know.">
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => update(i.id, { desc: e.target.value, descTouched: true })}
          />
        </Field>
        <button
          type="button"
          className={`review-check ${i.reviewed ? "is-on" : ""}`}
          role="checkbox"
          aria-checked={i.reviewed}
          onClick={() => update(i.id, { reviewed: !i.reviewed })}
        >
          <span className="check">{i.reviewed && <Icon.Check />}</span>
          I have reviewed the AI-suggested title, category, color and description.
        </button>

        <h2 className="form-h">From you</h2>
        <Field label="Brand">
          <input
            list="brand-options"
            value={i.noBrand ? "" : i.brand}
            disabled={i.noBrand}
            placeholder="e.g. Reformation"
            onChange={(e) => update(i.id, { brand: e.target.value })}
          />
          <datalist id="brand-options">
            {getBrands().map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>
        <button
          type="button"
          className="inline-check"
          role="checkbox"
          aria-checked={i.noBrand}
          onClick={() => update(i.id, { noBrand: !i.noBrand })}
        >
          <span className="check">{i.noBrand && <Icon.Check />}</span>No brand, or I am not sure
        </button>
        <Field label="Size">
          <input
            value={i.size}
            placeholder="e.g. S, 28, 8"
            onChange={(e) => update(i.id, { size: e.target.value })}
          />
        </Field>
        <div className="filter-options">
          {SIZE_QUICK.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={i.size === s}
              className={`chip-btn ${i.size === s ? "is-on" : ""}`}
              onClick={() => update(i.id, { size: s })}
            >
              {s}
            </button>
          ))}
        </div>
        <Field
          label="Measurements (optional)"
          hint="Buyers love these. Bust, waist, length, in inches."
        >
          <input
            value={i.measure}
            placeholder={'Bust 34" · Waist 28" · Length 47"'}
            onChange={(e) => update(i.id, { measure: e.target.value })}
          />
        </Field>
        <fieldset className="field">
          <legend className="field-label">Condition</legend>
          <div className="radio-list">
            {CONDITIONS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={i.condition === c.value}
                className={`radio ${i.condition === c.value ? "is-on" : ""}`}
                onClick={() => update(i.id, { condition: c.value })}
              >
                <strong>{c.value}</strong>
                <span>{c.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="two">
          <Field label="Times worn">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={i.worn}
              placeholder="0"
              onChange={(e) => update(i.id, { worn: e.target.value })}
            />
          </Field>
          <Field label="Original price (optional)" hint="Leave blank if unsure.">
            <span className="money-input">
              <i>$</i>
              <input
                inputMode="decimal"
                value={i.retail}
                onChange={(e) => update(i.id, { retail: e.target.value.replace(/[^0-9.]/g, "") })}
              />
            </span>
          </Field>
        </div>
      </div>
    </>
  );
}

/* ---------- Step 4: current condition ---------- */

function ConditionStep({ d, update }: Ctx) {
  const items = selected(d);
  const [i, pick] = useActive(items);
  const [busy, setBusy] = useState(false);
  if (!i) return null;

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const photos = await Promise.all(Array.from(files).slice(0, 4).map(fileToProductPhoto));
    update(i.id, { photos: [...i.photos, ...photos].slice(0, 6) });
    setBusy(false);
  }
  async function sampleCrop() {
    setBusy(true);
    const zoom = ["Bags", "Shoes", "Accessories"].includes(i.category) ? 3.2 : 2;
    update(i.id, {
      photos: [...i.photos, await cropAround(photoUrl(d.outfitPhoto!), i.x, i.y, zoom)].slice(0, 6),
    });
    setBusy(false);
  }
  const toggleFlaw = (f: string) =>
    update(i.id, {
      noFlaws: false,
      flawTypes: i.flawTypes.includes(f) ? i.flawTypes.filter((x) => x !== f) : [...i.flawTypes, f],
    });

  return (
    <>
      <h1 className="sell-title">Show it as it is today.</h1>
      <p className="sell-sub">Honest photos and notes build trust and prevent returns.</p>
      <ItemTabs items={items} active={i.id} onPick={pick} done={conditionDone} />
      <div className="form">
        <p className="field-label">Current photos (optional)</p>
        <div className="photo-grid">
          {i.photos.map((p, n) => (
            <div key={n} className="photo-thumb">
              <img src={p} alt="" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => update(i.id, { photos: i.photos.filter((_, k) => k !== n) })}
              >
                ×
              </button>
            </div>
          ))}
          <label className="photo-add">
            <input type="file" accept="image/*" multiple onChange={(e) => add(e.target.files)} />
            <span>+</span>
            {busy ? "…" : "Add photo"}
          </label>
        </div>
        {d.mode === "outfit" && (
          <button type="button" className="text-btn left" onClick={sampleCrop} disabled={busy}>
            Use a close-up of this piece from the outfit photo (prototype)
          </button>
        )}

        <fieldset className="field">
          <legend className="field-label">Any flaws or signs of wear?</legend>
          <div className="filter-options">
            <button
              type="button"
              aria-pressed={i.noFlaws}
              className={`chip-btn ${i.noFlaws ? "is-on" : ""}`}
              onClick={() => update(i.id, { noFlaws: !i.noFlaws, flawTypes: [], flawNote: "" })}
            >
              No flaws
            </button>
            {FLAW_TYPES.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={i.flawTypes.includes(f)}
                className={`chip-btn ${i.flawTypes.includes(f) ? "is-on" : ""}`}
                onClick={() => toggleFlaw(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </fieldset>
        {!i.noFlaws && (
          <Field
            label="Describe it"
            hint="Where is it, and how noticeable? Mention any alterations too."
          >
            <textarea
              rows={3}
              value={i.flawNote}
              placeholder="Small mark near the left hem, about 1 cm."
              onChange={(e) => update(i.id, { flawNote: e.target.value })}
            />
          </Field>
        )}
      </div>
    </>
  );
}

/* ---------- Step 5: pricing ---------- */

function PriceStep({ d, update, patch }: Ctx) {
  const items = selected(d);
  const [i, pick] = useActive(items);
  const { location, profile } = useStore();
  const [picking, setPicking] = useState(false);
  // Start from where the seller browses, or the city in their profile; they can change it.
  const suggested = location.place ?? findPlace(publicLocation(profile.shipFrom));
  useEffect(() => {
    if (!d.area && suggested) patch({ area: suggested });
  }, [d.area, suggested, patch]);
  if (!i) return null;
  const price = parsePrice(i.price);
  const similar = similarRange(i.category);
  const retail = parsePrice(i.retail);

  return (
    <>
      <h1 className="sell-title">Price &amp; pickup.</h1>
      <p className="sell-sub">
        Set an asking price for each piece and where buyers can pick up. Buyers message you to agree
        on the details; OOTDed never takes a cut or handles payments.
      </p>
      <ItemTabs items={items} active={i.id} onPick={pick} done={priceDone} />
      <div className="price-item">
        <Crop d={d} i={i} className="piece-thumb" />
        <div>
          <strong>{i.title}</strong>
          <span className="item-meta">
            {i.condition} · Size {i.size}
          </span>
        </div>
      </div>
      <div className="form">
        <Field label="Asking price">
          <span className="money-input big">
            <i>$</i>
            <input
              inputMode="decimal"
              value={i.price}
              placeholder="0"
              onChange={(e) => update(i.id, { price: e.target.value.replace(/[^0-9.]/g, "") })}
            />
          </span>
        </Field>
        {(similar || retail > 0) && (
          <p className="field-hint">
            {similar && (
              <>
                Similar {i.category.toLowerCase()} on OOTDed are listed from ${similar.min} to $
                {similar.max}.{" "}
              </>
            )}
            {retail > 0 && price > 0 && (
              <>That is {Math.round((price / retail) * 100)}% of the original price.</>
            )}
          </p>
        )}
        <button
          type="button"
          className="inline-check"
          role="checkbox"
          aria-checked={!!i.negotiable}
          onClick={() => update(i.id, { negotiable: !i.negotiable })}
        >
          <span className="check">{i.negotiable && <Icon.Check />}</span>
          Price is negotiable (open to offers)
        </button>
      </div>

      <section className="form pickup-section" aria-label="Location and handover">
        <h2 className="pickup-title">Where are your pieces?</h2>
        <div className="location-current">
          <Icon.Pin />
          <span>{d.area ? <strong>{d.area.label}</strong> : "Choose your city or ZIP code"}</span>
          <button type="button" className="text-btn" onClick={() => setPicking(true)}>
            {d.area ? "Change" : "Choose"}
          </button>
        </div>
        <p className="field-hint">
          Buyers only see this city and an approximate distance. Never post your address; share
          meeting details privately in messages.
        </p>
        <fieldset className="pickup-options">
          <legend className="field-label">How can buyers get them?</legend>
          <button
            type="button"
            className="inline-check"
            role="checkbox"
            aria-checked={d.pickup}
            onClick={() => patch({ pickup: !d.pickup })}
          >
            <span className="check">{d.pickup && <Icon.Check />}</span>
            Local pickup
          </button>
          <button
            type="button"
            className="inline-check"
            role="checkbox"
            aria-checked={d.shipping}
            onClick={() => patch({ shipping: !d.shipping })}
          >
            <span className="check">{d.shipping && <Icon.Check />}</span>
            Shipping, arranged with the buyer
          </button>
          {!d.pickup && !d.shipping && (
            <p className="field-error">Choose local pickup, shipping or both.</p>
          )}
        </fieldset>
      </section>
      {picking && (
        <LocationSheet
          title="Listing location"
          intro="Choose the city buyers will see. Your exact address is never shown."
          withRadius={false}
          initial={{ place: d.area, radius: null }}
          onSave={(pref) => patch({ area: pref.place })}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}

/* ---------- Step 6: preview ---------- */

const sellerOf = (p: Profile) => ({
  username: p.username,
  location: publicLocation(p.shipFrom),
});

function PreviewStep({ d, patch, go }: Ctx) {
  const items = selected(d);
  const { profile } = useStore();
  const look = buildOutfit(d, "preview", sellerOf(profile));
  const total = items.reduce((n, x) => n + parsePrice(x.price), 0);
  return (
    <>
      <h1 className="sell-title">Preview your listing.</h1>
      <p className="sell-sub">This is how buyers will see your look and each piece.</p>
      <div className="pieces-layout">
        <div className="edit-photo-col">
          <div className="edit-photo static">
            <img src={photoUrl(look.image)} alt="Your outfit" />
            {d.mode === "outfit" &&
              look.items.map((it, n) => (
                <span
                  key={it.id}
                  className="preview-tag"
                  style={{ left: `${it.tag[0]}%`, top: `${it.tag[1]}%` }}
                >
                  {n + 1}
                </span>
              ))}
          </div>
          <div className="preview-meta">
            <strong>{look.seller}</strong>
            <span className="item-meta">{look.occasion} · New seller</span>
            <span className="item-meta">
              {d.area?.label ?? "No location"} · {deliveryLabel(d)}
            </span>
            <p className="caption small">{look.caption}</p>
            <button type="button" className="text-btn left" onClick={() => go(2)}>
              Edit pieces and caption
            </button>
          </div>
        </div>
        <div className="piece-list">
          <div className="section-head">
            <h2>Shop This Look</h2>
            <span className="item-meta">
              {items.length} {items.length === 1 ? "listing" : "listings"} · {usd(total)} in total
            </span>
          </div>
          {items.map((i, n) => {
            return (
              <article key={i.id} className="preview-card">
                <div className="preview-card-top">
                  <Crop d={d} i={i} className="piece-thumb" />
                  <div className="piece-body">
                    <span className="item-brand">{i.noBrand ? "Unbranded" : i.brand}</span>
                    <strong>{i.title}</strong>
                    <span className="item-meta">
                      Size {i.size} · {i.condition} · Worn{" "}
                      {Number(i.worn) === 1 ? "once" : `${i.worn} times`}
                    </span>
                    <span className="item-price">
                      <b>{usd(parsePrice(i.price))}</b>
                      {parsePrice(i.retail) > 0 && <s>{usd(parsePrice(i.retail))}</s>}
                    </span>
                    <span className="status status-available">
                      <i />
                      Available
                    </span>
                  </div>
                </div>
                <p className="preview-flaw">
                  <b>Condition notes.</b> {flawText(i)}
                </p>
                <p className="field-hint">
                  Asking price · {i.negotiable ? "open to offers" : "firm"}
                </p>
                <div className="edit-links">
                  <span className="field-hint">Piece {n + 1}</span>
                  <button type="button" className="text-btn" onClick={() => go(3)}>
                    Details
                  </button>
                  <button type="button" className="text-btn" onClick={() => go(4)}>
                    Condition
                  </button>
                  <button type="button" className="text-btn" onClick={() => go(5)}>
                    Price
                  </button>
                </div>
              </article>
            );
          })}
          <button
            type="button"
            className="inline-check confirm"
            role="checkbox"
            aria-checked={d.confirmed}
            onClick={() => patch({ confirmed: !d.confirmed })}
          >
            <span className="check">{d.confirmed && <Icon.Check />}</span>
            I confirm this information is accurate and I have reviewed everything suggested by AI.
          </button>
        </div>
      </div>
    </>
  );
}

/* ---------- Success ---------- */

function Success({ id, reset }: { id: string; reset: () => void }) {
  const { listings } = useStore();
  const look = listings.find((l) => l.id === id);
  return (
    <div className="success">
      <span className="done-mark">
        <Icon.Check />
      </span>
      <h1 className="sell-title">Your look is live.</h1>
      <p className="sell-sub">
        {look
          ? `${look.items.length} ${look.items.length === 1 ? "piece is" : "pieces are"}`
          : "Your pieces are"}{" "}
        now on Discover and in search. Interested buyers will message you; reply from Messages to
        arrange pickup or shipping, then mark pieces Pending or Sold from your profile.
      </p>
      {look && (
        <img className="success-photo" src={photoUrl(look.image)} alt="Your published look" />
      )}
      <div className="success-actions">
        <a className="btn btn-primary" href={`#/outfit/${id}`}>
          View your look
        </a>
        <a className="btn btn-outline" href="#/">
          See it on Discover
        </a>
        <a className="btn btn-outline" href="#/profile">
          Your active listings
        </a>
        <button className="text-btn" type="button" onClick={reset}>
          List another outfit
        </button>
      </div>
    </div>
  );
}

/* ---------- Flow container ---------- */

export function Sell() {
  const { draft: d, setDraft, resetDraft, publish, listings, profile } = useStore();
  const { mode, account } = useAuth();
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const patch = (p: Partial<Draft>) => setDraft((x) => ({ ...x, ...p }));
  const update = (id: string, p: Partial<DraftItem>) =>
    setDraft((x) => ({
      ...x,
      items: x.items.map((i) => {
        if (i.id !== id) return i;
        const next = { ...i, ...p };
        if (!next.titleTouched && ("category" in p || "color" in p))
          next.title = suggestTitle(next.category, next.color);
        return next;
      }),
    }));
  const go = (step: number) => patch({ step });
  const ctx: Ctx = { d, patch, update, go };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [d.step, d.publishedId]);

  if (d.publishedId) {
    return (
      <>
        <Header title="Sell" />
        <main className="detail sell-page">
          <Success id={d.publishedId} reset={resetDraft} />
        </main>
      </>
    );
  }

  const valid = stepValid(d, d.step);
  const last = d.step === STEPS.length;
  const why: Record<number, string> = {
    1: d.mode === "outfit" ? "Add a photo to continue." : "Add at least one photo to continue.",
    2:
      selected(d).length === 0
        ? "Select at least one piece to sell."
        : "Choose an occasion to continue.",
    3: "Review the suggestions and fill in brand, size, condition and times worn for each piece.",
    4: "For each piece, choose “No flaws” or describe what you see.",
    5: !selected(d).every(priceDone)
      ? "Enter an asking price for each piece."
      : !d.area
        ? "Choose the city where your pieces are."
        : "Choose local pickup, shipping or both.",
    6: "Confirm the information to publish.",
  };

  async function publishNow() {
    setPublishError(null);
    if (mode === "local" || !account) {
      const id = `mine${Date.now().toString(36)}`;
      publish(buildOutfit(d, id, sellerOf(profile)));
      patch({ publishedId: id });
      return;
    }
    setPublishing(true);
    try {
      const look = await publishListing(d, account);
      publish(look);
      patch({ publishedId: look.id });
    } catch (e) {
      setPublishError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <>
      <Header title="Sell" onBack={d.step > 1 ? () => go(d.step - 1) : undefined} />
      <main className="detail sell-page">
        <div
          className="progress"
          aria-label={`Step ${d.step} of ${STEPS.length}: ${STEPS[d.step - 1]}`}
        >
          <div className="progress-bars">
            {STEPS.map((s, n) => (
              <button
                key={s}
                type="button"
                disabled={n + 1 >= d.step}
                className={n + 1 <= d.step ? "is-done" : ""}
                aria-label={`Go to ${s}`}
                onClick={() => go(n + 1)}
              />
            ))}
          </div>
          <span>
            Step {d.step} of {STEPS.length} · {STEPS[d.step - 1]}
          </span>
          {listings.length > 0 && (
            <a href="#/profile" className="text-btn">
              Your listings ({listings.length})
            </a>
          )}
        </div>

        {d.step === 1 && <PhotosStep {...ctx} setDraft={setDraft} />}
        {d.step === 2 && <PiecesStep {...ctx} setDraft={setDraft} />}
        {d.step === 3 && <DetailsStep {...ctx} />}
        {d.step === 4 && <ConditionStep {...ctx} />}
        {d.step === 5 && <PriceStep {...ctx} />}
        {d.step === 6 && <PreviewStep {...ctx} />}

        <div className="sell-actions">
          {publishError && last && (
            <div className="notice error" role="alert">
              <strong>Couldn’t publish your look</strong>
              <p>{publishError} Your draft is saved; try again.</p>
            </div>
          )}
          {!valid && <p className="why">{d.scanning ? "Finding pieces…" : why[d.step]}</p>}
          <div className="sell-actions-row">
            {d.step > 1 && (
              <button className="btn btn-outline back" type="button" onClick={() => go(d.step - 1)}>
                Back
              </button>
            )}
            <button
              className="btn btn-primary"
              type="button"
              disabled={!valid || d.scanning || publishing}
              onClick={() => (last ? void publishNow() : go(d.step + 1))}
            >
              {publishing
                ? "Publishing…"
                : last
                  ? `Publish ${selected(d).length} ${selected(d).length === 1 ? "listing" : "listings"}`
                  : "Continue"}
            </button>
          </div>
        </div>
      </main>
    </>
  );
}
