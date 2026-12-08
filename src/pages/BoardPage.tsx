import { useEffect, useRef, useState } from "react";
import {
  BOARD_SWATCHES,
  boardRefs,
  fileToInspiration,
  isHexColor,
  newElement,
  restack,
  type BoardElement,
} from "../board";
import { itemById, outfitById, photoUrl } from "../data";
import { BoardCanvas } from "../components/BoardCanvas";
import { Header, Icon, ItemCrop } from "../components/ui";
import { useDialog } from "../components/useDialog";
import { useStore } from "../store";
import { NotFound } from "./OutfitDetail";
import "../profile.css";

type Panel = "add" | "background" | null;

/** One moodboard: view the collage, or edit it (add, move, resize, rotate, layer, colour). */
export function BoardPage({ id, startEditing = false }: { id: string; startEditing?: boolean }) {
  const { boards, updateBoard, deleteBoard, savesLoaded } = useStore();
  const board = boards.find((b) => b.id === id);
  // A just-created board opens straight into the editor (#/board/<id>/edit).
  const [editing, setEditing] = useState(startEditing);
  const [elements, setElements] = useState<BoardElement[]>(board?.elements ?? []);
  const [background, setBackground] = useState(board?.background ?? "#f4efe8");
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The custom colour picker fires continuously while dragging: save once it settles.
  const bgTimer = useRef<number | undefined>(undefined);

  // Take the stored board once it is available (also when opening straight into the editor
  // after a reload), then follow changes made elsewhere, but never mid-edit.
  const initialized = useRef(!!board);
  useEffect(() => {
    if (board && (!editing || !initialized.current)) {
      initialized.current = true;
      setElements(board.elements);
      setBackground(board.background);
    }
  }, [board, editing]);

  if (!board)
    return savesLoaded ? (
      <NotFound />
    ) : (
      <>
        <Header title="Moodboard" />
        <p className="field-hint board-none">Loading your moodboard…</p>
      </>
    );

  const commit = (next: BoardElement[], bg?: string) => {
    setElements(next);
    setSaving("saving");
    void updateBoard(id, next, bg).then(() => setSaving("saved"));
  };
  const sel = elements.find((e) => e.id === selected);

  return (
    <>
      <Header title="Moodboard" />
      <main className={`detail narrow board-page ${editing ? "is-editing" : ""}`}>
        <div className="board-title">
          <div>
            <h1 className="page-title">{board.name}</h1>
            <span className="item-meta" role="status">
              {editing
                ? saving === "saving"
                  ? "Saving…"
                  : saving === "saved"
                    ? "All changes saved"
                    : "Drag, resize and rotate. Changes save automatically."
                : `${elements.length} ${elements.length === 1 ? "piece" : "pieces"} on the board`}
            </span>
          </div>
          <button
            type="button"
            className={`btn ${editing ? "btn-primary" : "btn-outline"} board-mode`}
            onClick={() => {
              setEditing(!editing);
              setSelected(null);
              setPanel(null);
              setSaving("idle");
              if (editing && window.location.hash.endsWith("/edit"))
                history.replaceState(null, "", `#/board/${id}`);
            }}
          >
            {editing ? "Done" : "Edit"}
          </button>
        </div>

        <div className="board-stage">
          <BoardCanvas
            label={`${board.name} moodboard`}
            elements={elements}
            background={background}
            editable={editing}
            linked={!editing}
            selected={selected}
            onSelect={setSelected}
            onChange={setElements}
            onCommit={(next) => commit(next)}
          />
          {editing && elements.length === 0 && (
            <div className="board-blank">
              <p>A blank canvas.</p>
              <span className="field-hint">
                Add saved outfits, pieces and your own images, then arrange them however you like.
              </span>
              <button type="button" className="btn btn-primary" onClick={() => setPanel("add")}>
                + Add content
              </button>
            </div>
          )}
        </div>

        {!editing && elements.length === 0 && (
          <div className="no-results board-empty">
            <h2>An empty canvas.</h2>
            <p>
              Add saved looks, single pieces and your own inspiration photos, then arrange them.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
              Start styling
            </button>
          </div>
        )}

        {editing && (
          <div className="board-tools" role="toolbar" aria-label="Moodboard tools">
            <button type="button" className="board-add-btn" onClick={() => setPanel("add")}>
              + Add content
            </button>
            <button type="button" onClick={() => setPanel("background")}>
              <span className="swatch-dot" style={{ background }} aria-hidden /> Background
            </button>
          </div>
        )}
        {editing && sel && (
          <div className="board-tools is-selection" role="toolbar" aria-label="Selected piece">
            <button type="button" onClick={() => commit(restack(elements, sel.id, 1))}>
              Forward
            </button>
            <button type="button" onClick={() => commit(restack(elements, sel.id, -1))}>
              Backward
            </button>
            <button
              type="button"
              onClick={() => {
                commit(elements.filter((e) => e.id !== sel.id));
                setSelected(null);
              }}
            >
              Remove
            </button>
            <button type="button" className="muted" onClick={() => setSelected(null)}>
              Deselect
            </button>
          </div>
        )}
        {editing && sel && (
          <p className="field-hint board-hint">
            Drag to move · ↘ to resize · ↻ to rotate. Removing a piece here keeps it in your saves.
          </p>
        )}

        {editing && (
          <div className="board-danger">
            <button
              type="button"
              className="text-btn muted"
              onClick={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                deleteBoard(id);
                window.location.hash = "#/saved/boards";
              }}
            >
              {confirmDelete ? "Tap again to delete this moodboard" : "Delete moodboard"}
            </button>
          </div>
        )}
      </main>

      {panel === "add" && (
        <ContentPicker
          elements={elements}
          onClose={() => setPanel(null)}
          onAdd={(added) => {
            commit([...elements, ...added]);
            setSelected(added[added.length - 1]?.id ?? null);
          }}
        />
      )}
      {panel === "background" && (
        <BackgroundSheet
          value={background}
          onClose={() => setPanel(null)}
          onPick={(c) => {
            setBackground(c);
            window.clearTimeout(bgTimer.current);
            bgTimer.current = window.setTimeout(() => commit(elements, c), 400);
          }}
        />
      )}
    </>
  );
}

interface Picked {
  kind: "outfit" | "item";
  ref: string;
}
interface PendingImage {
  key: string;
  dataUrl: string;
}

/**
 * The content picker: choose any number of saved outfits and saved pieces, and images from the
 * device, then add them all at once. They land near the centre for the person to arrange.
 */
function ContentPicker({
  elements,
  onAdd,
  onClose,
}: {
  elements: BoardElement[];
  onAdd: (added: BoardElement[]) => void;
  onClose: () => void;
}) {
  const { savedOutfits, savedItems, uploadBoardImage } = useStore();
  const ref = useDialog(onClose);
  const [tab, setTab] = useState<"looks" | "pieces" | "upload">("looks");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [images, setImages] = useState<PendingImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const looks = [...savedOutfits].flatMap((o) => outfitById(o) ?? []);
  const pieces = [...savedItems].flatMap((i) => itemById(i) ?? []);
  const onBoard = {
    outfit: new Set(boardRefs(elements, "outfit")),
    item: new Set(boardRefs(elements, "item")),
  };
  const isPicked = (kind: Picked["kind"], r: string) =>
    picked.some((p) => p.kind === kind && p.ref === r);
  const toggle = (kind: Picked["kind"], r: string) =>
    setPicked((list) =>
      isPicked(kind, r)
        ? list.filter((p) => !(p.kind === kind && p.ref === r))
        : [...list, { kind, ref: r }],
    );
  const count = picked.length + images.length;

  async function addAll() {
    setBusy(true);
    setError(null);
    const all = [...elements];
    const added: BoardElement[] = [];
    const place = (kind: BoardElement["kind"], source: { ref?: string; image?: string }) => {
      const el = newElement(all, kind, source);
      all.push(el);
      added.push(el);
    };
    picked.forEach((p) => place(p.kind, { ref: p.ref }));
    const failed: PendingImage[] = [];
    for (const img of images) {
      try {
        place("image", { image: await uploadBoardImage(img.dataUrl) });
      } catch {
        failed.push(img);
      }
    }
    setBusy(false);
    if (added.length) onAdd(added);
    if (failed.length) {
      // Keep the picker open with what didn't upload, so it can be retried.
      setPicked([]);
      setImages(failed);
      setTab("upload");
      setError(
        `${failed.length} ${failed.length === 1 ? "image" : "images"} couldn’t be uploaded. Check your connection and try again.`,
      );
    } else onClose();
  }

  const tile = (kind: Picked["kind"], r: string, art: React.ReactNode, label: string) => {
    const on = isPicked(kind, r);
    return (
      <li key={r}>
        <button
          type="button"
          role="checkbox"
          aria-checked={on}
          aria-label={label}
          className={on ? "is-on" : ""}
          onClick={() => toggle(kind, r)}
        >
          <span className="picker-art">
            {art}
            {on && (
              <span className="picker-check" aria-hidden>
                <Icon.Check />
              </span>
            )}
          </span>
          <span className="picker-label">
            {onBoard[kind].has(r) ? "On the board · " : ""}
            {label}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add content"
      onClick={onClose}
    >
      <div className="sheet board-add" ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>Add content</h2>
        <div className="occasion-list tabs" role="tablist">
          {(
            [
              ["looks", "Saved Outfits"],
              ["pieces", "Saved Pieces"],
              ["upload", "Upload Images"],
            ] as const
          ).map(([t, label]) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? "is-active" : ""}
              onClick={() => setTab(t)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "looks" &&
          (looks.length ? (
            <ul className="board-picker">
              {looks.map((o) =>
                tile("outfit", o.id, <img src={photoUrl(o.image)} alt="" />, o.seller),
              )}
            </ul>
          ) : (
            <p className="field-hint picker-empty">
              Save outfits with the bookmark and they’ll appear here.
            </p>
          ))}

        {tab === "pieces" &&
          (pieces.length ? (
            <ul className="board-picker">
              {pieces.map(({ outfit, item }) =>
                tile("item", item.id, <ItemCrop outfit={outfit} item={item} />, item.name),
              )}
            </ul>
          ) : (
            <p className="field-hint picker-empty">Save single pieces and they’ll appear here.</p>
          ))}

        {tab === "upload" && (
          <div className="board-upload">
            <p className="field-hint">
              Travel photos, textures, colours, accessories: anything that sets the mood. Only you
              can see your moodboards.
            </p>
            {images.length > 0 && (
              <ul className="board-picker">
                {images.map((img, n) => (
                  <li key={img.key}>
                    <div className="picker-upload">
                      <img src={img.dataUrl} alt={`Image ${n + 1} to add`} />
                      <button
                        type="button"
                        aria-label={`Don’t add image ${n + 1}`}
                        onClick={() => setImages((list) => list.filter((x) => x.key !== img.key))}
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <label className="btn btn-outline upload-btn">
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={busy}
                onChange={async (e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = "";
                  setError(null);
                  const ready = await Promise.all(
                    files.map((f) => fileToInspiration(f).catch(() => null)),
                  );
                  const ok = ready.filter((x): x is string => !!x);
                  if (ok.length < files.length)
                    setError("Some files couldn’t be read as images. Try JPEG or PNG.");
                  setImages((list) => [
                    ...list,
                    ...ok.map((dataUrl) => ({ key: crypto.randomUUID(), dataUrl })),
                  ]);
                }}
              />
              {images.length ? "Choose more images" : "Choose images"}
            </label>
          </div>
        )}

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="picker-actions">
          <button className="btn btn-outline" type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={!count || busy}
            onClick={() => void addAll()}
          >
            {busy ? "Adding…" : count ? `Add ${count} to board` : "Select content"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Curated background colours plus a custom colour picker. */
function BackgroundSheet({
  value,
  onPick,
  onClose,
}: {
  value: string;
  onPick: (color: string) => void;
  onClose: () => void;
}) {
  const ref = useDialog(onClose);
  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Background colour"
      onClick={onClose}
    >
      <div className="sheet" ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>Background</h2>
        <div className="board-swatches">
          {BOARD_SWATCHES.map((s) => (
            <button
              key={s.color}
              type="button"
              aria-pressed={value.toLowerCase() === s.color}
              aria-label={s.name}
              className={value.toLowerCase() === s.color ? "is-on" : ""}
              style={{ background: s.color }}
              onClick={() => onPick(s.color)}
            />
          ))}
          <label className="board-custom" aria-label="Custom colour">
            <input
              type="color"
              value={isHexColor(value) ? value : "#f4efe8"}
              onChange={(e) => onPick(e.target.value)}
            />
            <span>Custom</span>
          </label>
        </div>
        <button className="btn btn-primary" type="button" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
