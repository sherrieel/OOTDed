import { useState } from "react";
import { effectiveStatus, itemById, outfits } from "../data";
import { useStore } from "../store";
import { BoardSheet } from "../components/BoardSheet";
import { Header } from "../components/ui";
import { itemMeta } from "../search";
import { OutfitCard } from "./Discover";
import { ItemCard } from "./Search";
import "../profile.css";

type Tab = "looks" | "items";

export function Saved() {
  const { savedOutfits, savedItems, boards, createBoard, deleteBoard, purchased, applySearch } =
    useStore();
  const [tab, setTab] = useState<Tab>("looks");
  const [boardId, setBoardId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ kind: "outfit" | "item"; id: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const board = boards.find((b) => b.id === boardId) ?? null;
  const allLooks = outfits.filter((o) => savedOutfits.has(o.id));
  const allItems = [...savedItems].flatMap((id) => itemById(id) ?? []);
  const looks = board ? allLooks.filter((o) => board.outfits.includes(o.id)) : allLooks;
  const items = board ? allItems.filter((e) => board.items.includes(e.item.id)) : allItems;
  const count = (b: (typeof boards)[number]) =>
    tab === "looks"
      ? b.outfits.filter((id) => savedOutfits.has(id)).length
      : b.items.filter((id) => savedItems.has(id)).length;

  const boardsOf = (kind: "outfit" | "item", id: string) =>
    boards.filter((b) => (kind === "outfit" ? b.outfits : b.items).includes(id)).length;

  function addBoard() {
    const id = createBoard(name);
    setName("");
    setCreating(false);
    if (id) setBoardId(id);
  }

  const boardButton = (kind: "outfit" | "item", id: string) => {
    const n = boardsOf(kind, id);
    return (
      <button type="button" className="board-btn" onClick={() => setSheet({ kind, id })}>
        {n ? `In ${n} ${n === 1 ? "moodboard" : "moodboards"}` : "+ Add to moodboard"}
      </button>
    );
  };

  return (
    <>
      <Header />
      <main className="detail narrow saved-page">
        <h1 className="page-title">Saved</h1>

        <div className="occasion-list tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === "looks"}
            className={tab === "looks" ? "is-active" : ""}
            onClick={() => setTab("looks")}
          >
            Saved Looks ({allLooks.length})
          </button>
          <button
            role="tab"
            aria-selected={tab === "items"}
            className={tab === "items" ? "is-active" : ""}
            onClick={() => setTab("items")}
          >
            Saved Items ({allItems.length})
          </button>
        </div>

        <div className="board-row" aria-label="Moodboards">
          <button
            type="button"
            aria-pressed={!board}
            className={`chip-btn ${!board ? "is-on" : ""}`}
            onClick={() => {
              setBoardId(null);
              setConfirmDelete(false);
            }}
          >
            All ({tab === "looks" ? allLooks.length : allItems.length})
          </button>
          {boards.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={boardId === b.id}
              className={`chip-btn ${boardId === b.id ? "is-on" : ""}`}
              onClick={() => {
                setBoardId(b.id);
                setConfirmDelete(false);
              }}
            >
              {b.name} ({count(b)})
            </button>
          ))}
          {creating ? (
            <form
              className="board-inline"
              onSubmit={(e) => {
                e.preventDefault();
                addBoard();
              }}
            >
              <input
                autoFocus
                value={name}
                maxLength={28}
                placeholder="Moodboard name"
                aria-label="Moodboard name"
                onChange={(e) => setName(e.target.value)}
              />
              <button type="submit" className="text-btn" disabled={!name.trim()}>
                Add
              </button>
              <button type="button" className="text-btn muted" onClick={() => setCreating(false)}>
                Cancel
              </button>
            </form>
          ) : (
            <button type="button" className="chip-btn dashed" onClick={() => setCreating(true)}>
              + New moodboard
            </button>
          )}
        </div>

        {board && (
          <div className="board-head">
            <h2>{board.name}</h2>
            <button
              type="button"
              className="text-btn"
              onClick={() =>
                confirmDelete
                  ? (deleteBoard(board.id), setBoardId(null), setConfirmDelete(false))
                  : setConfirmDelete(true)
              }
            >
              {confirmDelete ? "Tap again to delete moodboard" : "Delete moodboard"}
            </button>
          </div>
        )}

        {tab === "looks" ? (
          looks.length ? (
            <div className="saved-grid">
              {looks.map((o) => {
                const soldOut = o.items.every((i) => effectiveStatus(i, purchased) === "sold");
                return (
                  <div key={o.id} className="saved-card">
                    <OutfitCard outfit={o} note={soldOut ? "Sold out" : undefined} />
                    {boardButton("outfit", o.id)}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="no-results">
              <h2>{board ? `Nothing in ${board.name} yet.` : "No saved looks yet."}</h2>
              <p>
                {board
                  ? "Use “Add to moodboard” on any saved look."
                  : "Tap the bookmark on any look to keep it here."}
              </p>
              <a className="btn btn-primary" href="#/">
                Discover outfits
              </a>
            </div>
          )
        ) : items.length ? (
          <div className="product-grid saved-items">
            {items.map(({ outfit, item }) => {
              const status = effectiveStatus(item, purchased);
              return (
                <ItemCard
                  key={item.id}
                  hit={{ outfit, item, status, score: 0, days: 0 }}
                  extra={
                    <div className="saved-extra">
                      {status === "sold" && (
                        <p className="sold-note">
                          This piece has sold.{" "}
                          <a
                            href="#/search"
                            onClick={() =>
                              applySearch({
                                mode: "items",
                                filters: { category: [itemMeta(item).category] },
                              })
                            }
                          >
                            Find similar
                          </a>
                        </p>
                      )}
                      {status === "reserved" && (
                        <p className="sold-note">Reserved for another buyer. It may come back.</p>
                      )}
                      {boardButton("item", item.id)}
                    </div>
                  }
                />
              );
            })}
          </div>
        ) : (
          <div className="no-results">
            <h2>{board ? `Nothing in ${board.name} yet.` : "No saved items yet."}</h2>
            <p>
              {board
                ? "Use “Add to moodboard” on any saved item."
                : "Save individual pieces to keep an eye on them."}
            </p>
            <a className="btn btn-primary" href="#/search">
              Browse items
            </a>
          </div>
        )}
      </main>
      {sheet && <BoardSheet kind={sheet.kind} id={sheet.id} onClose={() => setSheet(null)} />}
    </>
  );
}
