import { useState } from "react";
import { effectiveStatus, itemById, outfits } from "../data";
import { useStore } from "../store";
import { BoardSheet } from "../components/BoardSheet";
import { BoardCanvas } from "../components/BoardCanvas";
import { boardRefs } from "../board";
import { Header } from "../components/ui";
import { itemMeta } from "../search";
import { OutfitCard } from "./Discover";
import { ItemCard } from "./Search";
import "../profile.css";

type Tab = "looks" | "items" | "boards";

export function Saved({ tab: initialTab }: { tab?: string }) {
  const { savedOutfits, savedItems, boards, purchased, applySearch } = useStore();
  const [tab, setTabState] = useState<Tab>(
    initialTab === "boards" || initialTab === "items" ? initialTab : "looks",
  );
  const [sheet, setSheet] = useState<{ kind: "outfit" | "item"; id: string } | null>(null);

  const setTab = (t: Tab) => {
    setTabState(t);
    history.replaceState(null, "", `#/saved/${t}`); // keeps the tab when coming back
  };
  const looks = outfits.filter((o) => savedOutfits.has(o.id));
  const items = [...savedItems].flatMap((id) => itemById(id) ?? []);
  const boardsOf = (kind: "outfit" | "item", id: string) =>
    boards.filter((b) => boardRefs(b.elements, kind).includes(id)).length;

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
            Saved Looks ({looks.length})
          </button>
          <button
            role="tab"
            aria-selected={tab === "items"}
            className={tab === "items" ? "is-active" : ""}
            onClick={() => setTab("items")}
          >
            Saved Items ({items.length})
          </button>
          <button
            role="tab"
            aria-selected={tab === "boards"}
            className={tab === "boards" ? "is-active" : ""}
            onClick={() => setTab("boards")}
          >
            Moodboards ({boards.length})
          </button>
        </div>

        {tab === "boards" ? (
          <Moodboards />
        ) : tab === "looks" ? (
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
              <h2>No saved looks yet.</h2>
              <p>Tap the bookmark on any look to keep it here.</p>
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
            <h2>No saved items yet.</h2>
            <p>Save individual pieces to keep an eye on them.</p>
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

/** Moodboards as collage previews, plus a card to start a new one. */
function Moodboards() {
  const { boards, createBoard } = useStore();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  function create() {
    const id = createBoard(name);
    setName("");
    setCreating(false);
    if (id) window.location.hash = `#/board/${id}`;
  }

  return (
    <ul className="board-grid">
      {boards.map((b) => (
        <li key={b.id}>
          <a className="board-card" href={`#/board/${b.id}`}>
            <BoardCanvas
              label={`${b.name} moodboard preview`}
              elements={b.elements}
              background={b.background}
            />
            <strong>{b.name}</strong>
            <span className="item-meta">
              {b.elements.length ? `${b.elements.length} on the board` : "Empty canvas"}
            </span>
          </a>
        </li>
      ))}
      <li>
        {creating ? (
          <form
            className="board-new-card"
            onSubmit={(e) => {
              e.preventDefault();
              create();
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
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
              Create
            </button>
            <button type="button" className="text-btn muted" onClick={() => setCreating(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <button type="button" className="board-new-card" onClick={() => setCreating(true)}>
            <span aria-hidden>+</span>
            New moodboard
          </button>
        )}
      </li>
    </ul>
  );
}
