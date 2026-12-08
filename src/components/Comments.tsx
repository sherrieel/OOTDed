import { useEffect, useState, type FormEvent } from "react";
import { COMMENT_MAX, addComment, deleteComment, fetchComments, type Comment } from "../api/social";
import { requestSignIn, useAuth } from "../auth";
import { useStore } from "../store";

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

/** Comments on an outfit post: read by everyone, written by signed-in users. */
export function Comments({ outfitId }: { outfitId: string }) {
  const { mode, account } = useAuth();
  const { adjustCommentCount } = useStore();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "local") return;
    let live = true;
    fetchComments(outfitId)
      .then((c) => live && setComments(c))
      .catch((e: Error) => live && setLoadError(e.message));
    return () => {
      live = false;
    };
  }, [mode, outfitId]);

  async function post(e: FormEvent) {
    e.preventDefault();
    if (!account) return requestSignIn("comment");
    const body = draft.trim();
    if (!body) return setError("Write something first.");
    setPosting(true);
    setError(null);
    try {
      const c = await addComment(outfitId, account.profileId, body);
      setComments((list) => [...(list ?? []), c]);
      adjustCommentCount(outfitId, 1);
      setDraft("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPosting(false);
    }
  }

  async function remove(id: string) {
    setError(null);
    try {
      await deleteComment(id);
      setComments((list) => (list ?? []).filter((c) => c.id !== id));
      adjustCommentCount(outfitId, -1);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <section className="comments" id="comments" aria-labelledby="comments-title">
      <div className="section-head">
        <h2 id="comments-title">Comments</h2>
        {comments && <span className="item-meta">{comments.length}</span>}
      </div>

      {mode === "local" ? (
        <p className="field-hint">Comments need a Supabase connection.</p>
      ) : loadError ? (
        <p className="field-hint" role="alert">
          {loadError}
        </p>
      ) : !comments ? (
        <p className="field-hint">Loading comments…</p>
      ) : comments.length === 0 ? (
        <p className="field-hint">No comments yet. Ask the seller about fit, fabric or wear.</p>
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c.id} className="comment">
              {c.avatarUrl ? (
                <img className="comment-avatar" src={c.avatarUrl} alt="" />
              ) : (
                <span className="comment-avatar" aria-hidden>
                  {(c.displayName || c.username)[0]?.toUpperCase()}
                </span>
              )}
              <div className="comment-body">
                <p>
                  <strong>@{c.username}</strong>{" "}
                  <span className="item-meta">{ago(c.createdAt)}</span>
                </p>
                <p className="comment-text">{c.body}</p>
                {account?.profileId === c.profileId && (
                  <button
                    type="button"
                    className="text-btn left muted"
                    onClick={() => void remove(c.id)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {mode === "supabase" &&
        (account ? (
          <form className="comment-form" onSubmit={post} noValidate>
            <label className="sr-only" htmlFor={`comment-${outfitId}`}>
              Add a comment
            </label>
            <textarea
              id={`comment-${outfitId}`}
              rows={2}
              maxLength={COMMENT_MAX}
              placeholder="Add a comment…"
              value={draft}
              disabled={posting}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(null);
              }}
            />
            {/* Wait for the thread to load, or it would replace a just-posted comment. */}
            <button
              type="submit"
              className="btn btn-outline"
              disabled={posting || !draft.trim() || comments === null}
            >
              {posting ? "Posting…" : "Post"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => requestSignIn("comment")}
          >
            Log in to comment
          </button>
        ))}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
