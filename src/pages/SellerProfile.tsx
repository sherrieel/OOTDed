import { useEffect, useState } from "react";
import { fetchPublicProfile, type PublicProfile } from "../api/messages";
import { outfits } from "../data";
import { placeLine } from "../location";
import { useMessaging, useStartChat, type Person } from "../messaging";
import { useStore } from "../store";
import { Header, Icon, ItemRow } from "../components/ui";
import { OutfitCard } from "./Discover";
import { PersonAvatar, ReportSheet } from "./Messages";
import "../profile.css";

/** A seller's public page: their looks and pieces, with Message, Block and Report. */
export function SellerProfile({ username }: { username: string }) {
  const { profile, signedIn, location } = useStore();
  const m = useMessaging();
  const startChat = useStartChat();
  const looks = outfits.filter((o) => o.seller === `@${username}`);
  const first = looks[0];
  const [remote, setRemote] = useState<PublicProfile | null | undefined>(
    m.online ? undefined : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (!m.online) return;
    let live = true;
    fetchPublicProfile(username)
      .then((p) => live && setRemote(p))
      .catch(() => live && setRemote(null));
    return () => {
      live = false;
    };
  }, [m.online, username]);

  const isMe = signedIn && profile.username === username;
  if (isMe) {
    window.location.replace("#/profile");
    return null;
  }

  const person: Person | null = remote
    ? {
        id: remote.id,
        username: remote.username,
        displayName: remote.displayName,
        avatar: remote.avatar,
        location: first?.area?.label ?? remote.location,
        isDemo: remote.isDemo,
      }
    : first
      ? {
          id: m.online ? (first.sellerId ?? "") : username,
          username,
          displayName: username,
          avatar: first.sellerAvatar,
          location: first.area?.label ?? first.location,
          isDemo: !!first.demoSeller || !m.online,
        }
      : null;

  if (remote === undefined && !first)
    return (
      <>
        <Header title={`@${username}`} />
        <p className="for-you-note" role="status">
          Loading…
        </p>
      </>
    );
  if (!person)
    return (
      <>
        <Header title={`@${username}`} />
        <main className="detail narrow">
          <div className="no-results">
            <h2>We couldn’t find @{username}.</h2>
            <p>The account may have been removed.</p>
            <a className="btn btn-primary" href="#/">
              Back to Discover
            </a>
          </div>
        </main>
      </>
    );

  const pieces = looks.flatMap((o) => o.items.map((item) => ({ outfit: o, item })));
  const forSale = pieces.filter(({ item }) => item.status !== "sold");
  const blocked = m.isBlocked(person);
  const where = first ? placeLine(location.place, first.area) : null;

  return (
    <>
      <Header title={`@${person.username}`} />
      <main className="detail narrow profile-page seller-page">
        <div className="profile-head">
          <PersonAvatar person={person} size={72} />
          <div>
            <h1>{person.displayName}</h1>
            <span className="item-meta">@{person.username}</span>
            <span className="item-meta">
              <Icon.Pin /> {where ?? (person.location || "Location not shared")}
            </span>
          </div>
        </div>
        {remote?.bio && <p className="bio">{remote.bio}</p>}
        {first && first.rating > 0 && (
          <p className="item-meta">
            <Icon.Star /> {first.rating.toFixed(1)} · {first.reply}
          </p>
        )}
        <dl className="stats">
          <div>
            <dt>Looks</dt>
            <dd>{looks.length}</dd>
          </div>
          <div>
            <dt>For sale</dt>
            <dd>{forSale.length}</dd>
          </div>
          <div>
            <dt>Sold</dt>
            <dd>{pieces.length - forSale.length}</dd>
          </div>
        </dl>

        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || blocked}
            onClick={async () => {
              setBusy(true);
              setError(null);
              const e = await startChat(person);
              setBusy(false);
              if (e) setError(e);
            }}
          >
            {blocked ? "You blocked this user" : busy ? "Opening chat…" : "Message"}
          </button>
          {signedIn && (
            <div className="seller-safety">
              <button
                type="button"
                className="text-btn"
                onClick={async () => {
                  const e = await m.setBlocked(person, !blocked);
                  if (e) setError(e);
                  else
                    setNotice(
                      blocked ? `You unblocked @${username}.` : `You blocked @${username}.`,
                    );
                }}
              >
                {blocked ? "Unblock" : "Block"}
              </button>
              <span aria-hidden>·</span>
              <button type="button" className="text-btn" onClick={() => setReporting(true)}>
                Report
              </button>
            </div>
          )}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="field-hint" role="status">
              {notice}
            </p>
          )}
        </div>

        <h2 className="form-h">Looks</h2>
        {looks.length ? (
          <div className="saved-grid">
            {looks.map((o) => (
              <OutfitCard key={o.id} outfit={o} />
            ))}
          </div>
        ) : (
          <p className="field-hint">No looks listed right now.</p>
        )}
        {forSale.length > 0 && (
          <>
            <h2 className="form-h">Pieces for sale</h2>
            <div className="item-list">
              {forSale.map(({ outfit, item }) => (
                <ItemRow key={item.id} outfit={outfit} item={item} />
              ))}
            </div>
          </>
        )}
      </main>
      {reporting && (
        <ReportSheet
          other={person}
          conversationId={null}
          blockedByMe={blocked}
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
