import { useState } from "react";
import { itemById, outfits } from "../data";
import { distanceTo } from "../location";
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
  const { savedOutfits, savedItems, boards, applySearch, location } = useStore();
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
                const soldOut = o.items.every((i) => i.status === "sold");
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
              const status = item.status;
              return (
                <ItemCard
                  key={item.id}
                  hit={{
                    outfit,
                    item,
                    status,
                    score: 0,
                    days: 0,
                    miles: distanceTo(location.place, outfit.area),
                  }}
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
                      {status === "pending" && (
                        <p className="sold-note">
                          Pending with another buyer. Message the seller in case it comes back.
                        </p>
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

/** Moodboards as collage previews, and a clear way to start a new one from a blank canvas. */
function Moodboards() {
  const { boards, createBoard, savesLoaded } = useStore();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function create() {
    const clean = name.trim();
    if (!clean) return setError("Give your moodboard a name.");
    if (boards.some((b) => b.name.toLowerCase() === clean.toLowerCase()))
      return setError(`You already have a moodboard called “${clean}”.`);
    const id = createBoard(clean);
    if (id) window.location.hash = `#/board/${id}/edit`;
  }

  // Wait for the account's boards, so nothing created now is replaced when they arrive.
  if (!savesLoaded) return <p className="field-hint board-none">Loading your moodboards…</p>;

  return (
    <>
      {creating ? (
        <form
          className="board-create"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <label className="field">
            <span className="field-label">Name your moodboard</span>
            <input
              autoFocus
              value={name}
              maxLength={28}
              placeholder="e.g. Summer in Lisbon"
              aria-invalid={!!error}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
            {error && <span className="field-error">{error}</span>}
          </label>
          <div className="board-create-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setCreating(false);
                setName("");
                setError(null);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create and start styling
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="btn btn-primary board-create-btn"
          onClick={() => setCreating(true)}
        >
          + Create new moodboard
        </button>
      )}
      {boards.length ? (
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
                  {b.elements.length ? `${b.elements.length} on the board` : "Blank canvas"}
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="field-hint board-none">
          Moodboards are styling canvases: combine outfits, pieces and your own images.
        </p>
      )}
    </>
  );
}
