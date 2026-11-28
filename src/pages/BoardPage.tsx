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
export function BoardPage({ id }: { id: string }) {
  const { boards, updateBoard, deleteBoard } = useStore();
  const board = boards.find((b) => b.id === id);
  const [editing, setEditing] = useState(false);
  const [elements, setElements] = useState<BoardElement[]>(board?.elements ?? []);
  const [background, setBackground] = useState(board?.background ?? "#f4efe8");
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The custom colour picker fires continuously while dragging: save once it settles.
  const bgTimer = useRef<number | undefined>(undefined);

  // Follow the stored board when it loads or changes elsewhere, but never mid-edit.
  useEffect(() => {
    if (board && !editing) {
      setElements(board.elements);
      setBackground(board.background);
    }
  }, [board, editing]);

  if (!board) return boards.length ? <NotFound /> : <Header title="Moodboard" />;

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
            }}
          >
            {editing ? "Done" : "Edit"}
          </button>
        </div>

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
            {sel ? (
              <>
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
              </>
            ) : (
              <>
                <button type="button" onClick={() => setPanel("add")}>
                  + Add
                </button>
                <button type="button" onClick={() => setPanel("background")}>
                  <span className="swatch-dot" style={{ background }} aria-hidden /> Background
                </button>
              </>
            )}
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
        <AddSheet
          elements={elements}
          onClose={() => setPanel(null)}
          onAdd={(el) => {
            commit([...elements, el]);
            setSelected(el.id);
          }}
          onRemoveRef={(kind, ref) =>
            commit(elements.filter((e) => !(e.kind === kind && e.ref === ref)))
          }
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

/** Pick saved looks and pieces for the canvas, or upload an inspiration image. */
function AddSheet({
  elements,
  onAdd,
  onRemoveRef,
  onClose,
}: {
  elements: BoardElement[];
  onAdd: (el: BoardElement) => void;
  onRemoveRef: (kind: "outfit" | "item", ref: string) => void;
  onClose: () => void;
}) {
  const { savedOutfits, savedItems, uploadBoardImage } = useStore();
  const ref = useDialog(onClose);
  const [tab, setTab] = useState<"looks" | "pieces" | "upload">("looks");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const looks = [...savedOutfits].flatMap((o) => outfitById(o) ?? []);
  const pieces = [...savedItems].flatMap((i) => itemById(i) ?? []);
  const onBoard = (kind: "outfit" | "item") => new Set(boardRefs(elements, kind));
  const lookSet = onBoard("outfit");
  const pieceSet = onBoard("item");

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add to the moodboard"
      onClick={onClose}
    >
      <div className="sheet board-add" ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>Add to the board</h2>
        <div className="occasion-list tabs" role="tablist">
          {(
            [
              ["looks", `Saved looks (${looks.length})`],
              ["pieces", `Saved pieces (${pieces.length})`],
              ["upload", "Your image"],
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
              {looks.map((o) => {
                const on = lookSet.has(o.id);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      className={on ? "is-on" : ""}
                      onClick={() =>
                        on
                          ? onRemoveRef("outfit", o.id)
                          : onAdd(newElement(elements, "outfit", { ref: o.id }))
                      }
                    >
                      <img src={photoUrl(o.image)} alt="" />
                      <span>{on ? "On the board" : o.seller}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="field-hint">Save looks with the bookmark to add them here.</p>
          ))}

        {tab === "pieces" &&
          (pieces.length ? (
            <ul className="board-picker">
              {pieces.map(({ outfit, item }) => {
                const on = pieceSet.has(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      className={on ? "is-on" : ""}
                      onClick={() =>
                        on
                          ? onRemoveRef("item", item.id)
                          : onAdd(newElement(elements, "item", { ref: item.id }))
                      }
                    >
                      <ItemCrop outfit={outfit} item={item} />
                      <span>{on ? "On the board" : item.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="field-hint">Save single pieces to add them here.</p>
          ))}

        {tab === "upload" && (
          <div className="board-upload">
            <p className="field-hint">
              Travel photos, textures, colours, accessories: anything that sets the mood. Only you
              can see your moodboards.
            </p>
            <label className="btn btn-outline upload-btn">
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setBusy(true);
                  setError(null);
                  try {
                    const url = await uploadBoardImage(await fileToInspiration(file));
                    onAdd(newElement(elements, "image", { image: url }));
                    onClose();
                  } catch (err) {
                    setError(
                      (err as Error).message || "That file couldn’t be used. Try a JPEG or PNG.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              />
              {busy ? "Uploading…" : "Upload an image"}
            </label>
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
          </div>
        )}

        <button className="btn btn-primary" type="button" onClick={onClose}>
          Done
        </button>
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
