import { useState } from "react";
import { useStore } from "../store";
import { Icon } from "./ui";
import { useDialog } from "./useDialog";

/** Lets someone file a saved look or piece into one or more moodboards. */
export function BoardSheet({
  kind,
  id,
  onClose,
}: {
  kind: "outfit" | "item";
  id: string;
  onClose: () => void;
}) {
  const { boards, createBoard, toggleBoardMember } = useStore();
  const ref = useDialog(onClose);
  const [name, setName] = useState("");
  const key = kind === "outfit" ? "outfits" : "items";

  function create() {
    const boardId = createBoard(name);
    if (boardId) toggleBoardMember(boardId, kind, id);
    setName("");
  }

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add to moodboard"
      onClick={onClose}
    >
      <div className="sheet" ref={ref} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>Add to moodboard</h2>
        <ul className="board-options">
          {boards.map((b) => {
            const on = b[key].includes(id);
            return (
              <li key={b.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  className={on ? "is-on" : ""}
                  onClick={() => toggleBoardMember(b.id, kind, id)}
                >
                  <span className="check">{on && <Icon.Check />}</span>
                  <strong>{b.name}</strong>
                  <span className="item-meta">{b.outfits.length + b.items.length} saved</span>
                </button>
              </li>
            );
          })}
        </ul>
        <form
          className="board-new"
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <input
            value={name}
            maxLength={28}
            placeholder="New moodboard, e.g. Wedding season"
            aria-label="New moodboard name"
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn btn-outline" type="submit" disabled={!name.trim()}>
            Create
          </button>
        </form>
        <button className="btn btn-primary" type="button" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
