import { useEffect, useRef, useState } from "react";
import { cropStyle, money, photoUrl } from "../data";
import {
  MESSAGE_MAX,
  QUICK_MESSAGES,
  REPORT_REASONS,
  SAFETY_NOTICE,
  livePreview,
  shortTime,
  useMessaging,
  useThread,
  type Conversation,
  type ItemPreview,
  type Person,
} from "../messaging";
import { Header, Icon, StatusBadge } from "../components/ui";
import { useDialog } from "../components/useDialog";
import { NotFound } from "./OutfitDetail";
import { useStore } from "../store";

export function Messages({ id }: { id?: string }) {
  return id ? <Chat id={id} /> : <Inbox />;
}

export function PersonAvatar({ person, size = 44 }: { person: Person; size?: number }) {
  return person.avatar ? (
    <img className="avatar" src={person.avatar} alt="" style={{ width: size, height: size }} />
  ) : (
    <span className="avatar" aria-hidden style={{ width: size, height: size }}>
      {person.username[0]?.toUpperCase()}
    </span>
  );
}

function ItemThumb({ item, className = "" }: { item: ItemPreview; className?: string }) {
  return (
    <span
      className={`chat-thumb ${className}`}
      aria-hidden
      style={
        item.photo
          ? {
              backgroundImage: `url("${photoUrl(item.photo)}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : item.image
            ? cropStyle(item.image, item.tag[0], item.tag[1], item.zoom)
            : undefined
      }
    />
  );
}

/** Rows of conversations (the inbox, and a short list on the profile). */
export function ConversationList({ list }: { list: Conversation[] }) {
  return (
    <ul className="inbox">
      {list.map((c) => (
        <li key={c.id}>
          <a
            className={`inbox-row ${c.unread && !c.blockedByMe ? "is-unread" : ""}`}
            href={`#/messages/${c.id}`}
          >
            <PersonAvatar person={c.other} />
            <div className="inbox-body">
              <div className="inbox-top">
                <strong>{c.other.displayName}</strong>
                <time dateTime={new Date(c.lastAt).toISOString()}>{shortTime(c.lastAt)}</time>
              </div>
              <span className="item-meta">
                @{c.other.username}
                {c.item ? ` · ${c.item.name}` : ""}
              </span>
              <div className="inbox-last">
                <span>
                  {c.blockedByMe ? "Blocked · " : ""}
                  {c.lastMine ? "You: " : ""}
                  {c.lastBody}
                </span>
                {c.unread > 0 && !c.blockedByMe && (
                  <i className="unread-dot" aria-label={`${c.unread} unread`}>
                    {c.unread}
                  </i>
                )}
              </div>
            </div>
            {c.item && <ItemThumb item={c.item} />}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Inbox() {
  const { conversations, loading, error, refresh } = useMessaging();
  return (
    <>
      <Header />
      <main className="detail narrow messages-page">
        <h1 className="page-title">Messages</h1>
        <p className="field-hint messages-intro">
          Private conversations with buyers and sellers. OOTDed doesn’t process payments, so agree
          on price, pickup or shipping here.
        </p>
        {error && (
          <div className="notice error" role="alert">
            <strong>Couldn’t load your messages</strong>
            <p>{error}</p>
            <button type="button" className="text-btn left" onClick={() => void refresh()}>
              Try again
            </button>
          </div>
        )}
        {loading ? (
          <p className="for-you-note" role="status">
            Loading conversations…
          </p>
        ) : conversations.length ? (
          <ConversationList list={conversations} />
        ) : (
          <div className="no-results">
            <h2>No messages yet.</h2>
            <p>
              Find a piece you love and tap Message Seller to ask if it’s still available or arrange
              a pickup.
            </p>
            <a className="btn btn-primary" href="#/">
              Discover looks
            </a>
          </div>
        )}
      </main>
    </>
  );
}

function Chat({ id }: { id: string }) {
  const m = useMessaging();
  const { listings } = useStore();
  const convo = m.conversation(id);
  const { messages, error } = useThread(id);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const count = messages?.length ?? 0;

  // Keep the newest message in view above the composer.
  useEffect(() => {
    if (count) window.scrollTo(0, document.documentElement.scrollHeight);
  }, [count]);

  if (!convo) {
    if (m.loading) return <Header title="Messages" />;
    return <NotFound />;
  }
  const other = convo.other;
  const item = livePreview(convo.item);
  // The piece's area describes the other person only when they are its seller.
  const theirArea = item && !listings.some((o) => o.id === item.outfitId) ? item.area : undefined;
  const blocked = convo.blockedByMe || convo.blockedMe;

  async function send(body: string) {
    setSending(true);
    setSendError(null);
    const e = await m.send(id, body);
    setSending(false);
    if (e) setSendError(e);
    else setText("");
  }

  return (
    <>
      <Header
        title={`@${other.username}`}
        onBack={() => {
          window.location.hash = "#/messages";
        }}
        action={
          <button
            type="button"
            className="header-action chat-menu-btn"
            aria-label="Conversation options"
            aria-haspopup="dialog"
            onClick={() => setMenu(true)}
          >
            <span aria-hidden>⋯</span>
          </button>
        }
      />
      <main className="detail narrow chat-page">
        <a className="chat-person" href={`#/seller/${other.username}`}>
          <PersonAvatar person={other} size={36} />
          <span>
            <strong>{other.displayName}</strong>
            <span className="item-meta">
              {[
                other.location || theirArea,
                other.isDemo ? "Demo seller (replies automatically)" : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
        </a>

        {item && (
          <a className="chat-item" href={`#/product/${item.id}`}>
            <ItemThumb item={item} />
            <span className="chat-item-body">
              <strong>
                <span className="item-brand">{item.brand}</span> {item.name}
              </strong>
              <span className="chat-item-line">
                <b>{money(item.price)}</b>
                <StatusBadge status={item.status} />
                {item.area && <span className="item-place">{item.area}</span>}
              </span>
            </span>
          </a>
        )}

        <div className="safety-notice" role="note">
          <Icon.Shield />
          <p>{SAFETY_NOTICE}</p>
        </div>

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <div className="notice" role="status">
            <p>{notice}</p>
          </div>
        )}

        <ol className="thread" aria-label="Messages" aria-live="polite">
          {(messages ?? []).map((msg, n, all) => {
            const day = new Date(msg.at).toDateString();
            const newDay = n === 0 || new Date(all[n - 1].at).toDateString() !== day;
            return (
              <li key={msg.id} className={msg.mine ? "is-mine" : "is-theirs"}>
                {newDay && (
                  <span className="thread-day">
                    {new Date(msg.at).toLocaleDateString([], {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                )}
                <p className={`bubble ${msg.pending ? "is-sending" : ""}`}>{msg.body}</p>
                <time dateTime={new Date(msg.at).toISOString()}>
                  {msg.pending
                    ? "Sending…"
                    : new Date(msg.at).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                </time>
              </li>
            );
          })}
        </ol>
        {messages && messages.length === 0 && (
          <p className="field-hint thread-empty">
            Say hello{item ? ` and ask about the ${item.name.toLowerCase()}` : ""}. Tap a quick
            message below to start.
          </p>
        )}

        <div className="composer-wrap">
          {blocked ? (
            <p className="composer-blocked">
              {convo.blockedByMe ? (
                <>
                  You blocked @{other.username}.{" "}
                  <button
                    type="button"
                    className="text-btn"
                    onClick={async () => {
                      const e = await m.setBlocked(other, false);
                      if (e) setSendError(e);
                    }}
                  >
                    Unblock
                  </button>
                </>
              ) : (
                "You can’t reply to this conversation."
              )}
            </p>
          ) : (
            <>
              <div className="quick-messages" aria-label="Quick messages">
                {QUICK_MESSAGES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="chip-btn"
                    onClick={() => {
                      setText(q);
                      inputRef.current?.focus();
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form
                className="composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!sending) void send(text);
                }}
              >
                <label className="sr-only" htmlFor="chat-input">
                  Message @{other.username}
                </label>
                <textarea
                  id="chat-input"
                  ref={inputRef}
                  rows={1}
                  value={text}
                  maxLength={MESSAGE_MAX}
                  placeholder="Write a message"
                  onChange={(e) => {
                    setText(e.target.value);
                    setSendError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (!sending && text.trim()) void send(text);
                    }
                  }}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sending || !text.trim()}
                >
                  Send
                </button>
              </form>
            </>
          )}
          {sendError && (
            <p className="field-error" role="alert">
              {sendError}
            </p>
          )}
        </div>
      </main>

      {menu && (
        <ChatMenu
          other={other}
          blockedByMe={convo.blockedByMe}
          onClose={() => setMenu(false)}
          onReport={() => {
            setMenu(false);
            setReporting(true);
          }}
          onBlock={async (block) => {
            setMenu(false);
            const e = await m.setBlocked(other, block);
            if (e) setSendError(e);
            else
              setNotice(
                block
                  ? `You blocked @${other.username}. They can’t message you, and you won’t see new messages from them.`
                  : `You unblocked @${other.username}.`,
              );
          }}
        />
      )}
      {reporting && (
        <ReportSheet
          other={other}
          conversationId={id}
          blockedByMe={convo.blockedByMe}
          onClose={() => setReporting(false)}
          onDone={(text) => {
            setReporting(false);
            setNotice(text);
          }}
        />
      )}
    </>
  );
}

function ChatMenu({
  other,
  blockedByMe,
  onClose,
  onReport,
  onBlock,
}: {
  other: Person;
  blockedByMe: boolean;
  onClose: () => void;
  onReport: () => void;
  onBlock: (block: boolean) => void;
}) {
  const ref = useDialog(onClose);
  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Conversation options"
      onClick={onClose}
    >
      <div
        className="sheet chat-sheet"
        ref={ref}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>@{other.username}</h2>
        <div className="sheet-actions">
          <a className="btn btn-outline" href={`#/seller/${other.username}`}>
            View profile
          </a>
          <button type="button" className="btn btn-outline" onClick={() => onBlock(!blockedByMe)}>
            {blockedByMe ? "Unblock user" : "Block user"}
          </button>
          <button type="button" className="btn btn-outline" onClick={onReport}>
            Report user
          </button>
        </div>
        <p className="field-hint">
          Blocking stops messages in both directions. Reports go to the OOTDed team for review.
        </p>
      </div>
    </div>
  );
}

function ReportSheet({
  other,
  conversationId,
  blockedByMe,
  onClose,
  onDone,
}: {
  other: Person;
  conversationId: string | null;
  blockedByMe: boolean;
  onClose: () => void;
  onDone: (notice: string) => void;
}) {
  const m = useMessaging();
  const ref = useDialog(onClose);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(!blockedByMe);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Report @${other.username}`}
      onClick={onClose}
    >
      <div
        className="sheet chat-sheet"
        ref={ref}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="sheet-close" type="button" onClick={onClose} aria-label="Close">
          <Icon.Close />
        </button>
        <h2>Report @{other.username}</h2>
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reason) return setError("Choose a reason.");
            setBusy(true);
            setError(null);
            const err = await m.report(other, conversationId, reason, details);
            const blockErr =
              !err && alsoBlock && !blockedByMe ? await m.setBlocked(other, true) : null;
            setBusy(false);
            if (err || blockErr) return setError(err ?? blockErr);
            onDone(
              `Thanks, your report about @${other.username} was sent.${alsoBlock && !blockedByMe ? " You also blocked them." : ""}`,
            );
          }}
        >
          <fieldset className="report-reasons">
            <legend className="field-label">What’s wrong?</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r.value} className="report-reason">
                <input
                  type="radio"
                  name="reason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                />
                {r.label}
              </label>
            ))}
          </fieldset>
          <label className="field">
            <span className="field-label">Details (optional)</span>
            <textarea
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </label>
          {!blockedByMe && (
            <button
              type="button"
              className="inline-check"
              role="checkbox"
              aria-checked={alsoBlock}
              onClick={() => setAlsoBlock(!alsoBlock)}
            >
              <span className="check">{alsoBlock && <Icon.Check />}</span>
              Also block @{other.username}
            </button>
          )}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Sending…" : "Send report"}
          </button>
        </form>
      </div>
    </div>
  );
}

export { ReportSheet };
