import type { ReactNode } from "react";
import {
  cropStyle,
  effectiveStatus,
  money,
  statusLabel,
  type Item,
  type Outfit,
  type Status,
} from "../data";
import { goBack } from "../router";
import { useStore } from "../store";

const ASSET = `${import.meta.env.BASE_URL}assets`;

export const Icon = {
  Heart: ({ filled = false, size = 20 }: { filled?: boolean; size?: number }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 20s-7.5-4.6-7.5-10.1A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />
    </svg>
  ),
  Comment: ({ size = 20 }: { size?: number }) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z" />
    </svg>
  ),
  Back: () => (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <path d="M15 5l-7 7 7 7" />
    </svg>
  ),
  Check: () => (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  ),
  Truck: () => (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden
    >
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7" />
      <circle cx="7" cy="17" r="1.8" />
      <circle cx="17" cy="17" r="1.8" />
    </svg>
  ),
  Shield: () => (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden
    >
      <path d="M12 3l7.5 3v5.5c0 4.5-3 8-7.5 9.5-4.5-1.5-7.5-5-7.5-9.5V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  ),
  Star: () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2.8l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 17l-5.8 3.3 1.4-6.4L2.7 9.5l6.5-.7z" />
    </svg>
  ),
  Close: () => (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`status status-${status}`}>
      <i aria-hidden />
      {statusLabel[status]}
    </span>
  );
}

export function SaveButton({
  saved,
  onToggle,
  label,
  inline,
}: {
  saved: boolean;
  onToggle: () => void;
  label: string;
  inline?: boolean;
}) {
  return (
    <button
      className={`save-button ${saved ? "is-saved" : ""} ${inline ? "is-static" : ""}`}
      type="button"
      aria-label={`${saved ? "Remove" : "Save"} ${label}`}
      aria-pressed={saved}
      onClick={onToggle}
    >
      <img src={`${ASSET}/26a27.svg`} alt="" />
    </button>
  );
}

export function ItemCrop({
  outfit,
  item,
  zoom,
  className = "",
  offset = [0, 0],
  photo,
}: {
  outfit: Outfit;
  item: Item;
  zoom?: number;
  className?: string;
  offset?: [number, number];
  /** A seller-uploaded product photo; falls back to the first one on the item. */
  photo?: string;
}) {
  const own = photo ?? item.photos?.[0];
  return (
    <div
      className={`item-crop ${className}`}
      role="img"
      aria-label={`${item.brand} ${item.name}`}
      style={
        own
          ? {
              backgroundImage: `url("${own}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : cropStyle(
              outfit.image,
              item.tag[0] + offset[0],
              item.tag[1] + offset[1],
              zoom ?? item.zoom,
            )
      }
    />
  );
}

export function Header({ title, onBack }: { title?: string; onBack?: () => void }) {
  const { bag } = useStore();
  const bagButton = (
    <a
      className="bag-button"
      href="#/bag"
      aria-label={`Open shopping bag${bag.length ? `, ${bag.length} items` : ""}`}
    >
      <img src={`${ASSET}/18216.svg`} alt="" />
      {bag.length > 0 && <span className="bag-count">{bag.length}</span>}
    </a>
  );

  if (title === undefined) {
    return (
      <header className="brand-header">
        <a className="wordmark" href="#/" aria-label="OOTDed home">
          OOTDed
        </a>
        <p className="brand-line">A second life for a great outfit.</p>
        {bagButton}
      </header>
    );
  }
  return (
    <header className="brand-header sub-header">
      <button className="back-button" type="button" onClick={onBack ?? goBack} aria-label="Go back">
        <Icon.Back />
      </button>
      <span className="sub-title">{title}</span>
      {bagButton}
    </header>
  );
}

export function BottomNav({ active }: { active: string }) {
  const { sales } = useStore();
  const unread = sales.filter((x) => x.unread).length;
  const items = [
    ["Discover", "b48b8.svg", "#/"],
    ["Search", "30eb8.svg", "#/search"],
    ["Sell", "44d73.svg", "#/sell"],
    ["Saved", "d4fa6.svg", "#/saved"],
    ["Profile", "f62f1.svg", "#/profile"],
  ];
  return (
    <nav className="bottom-shell" aria-label="Primary navigation">
      <div className="bottom-nav">
        {items.map(([label, icon, href]) => (
          <a
            className={`nav-item ${label === active ? "is-active" : ""} ${label === "Sell" ? "is-sell" : ""}`}
            href={href}
            key={label}
            aria-current={label === active ? "page" : undefined}
          >
            <span className="nav-icon">
              <img src={`${ASSET}/${icon}`} alt="" />
              {label === "Profile" && unread > 0 && (
                <i
                  className="nav-badge"
                  aria-label={`${unread} new ${unread === 1 ? "sale" : "sales"}`}
                >
                  {unread}
                </i>
              )}
            </span>
            <span>{label}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

/** Product row used in "Shop This Look", the bag and Saved. */
export function ItemRow({
  outfit,
  item,
  children,
}: {
  outfit: Outfit;
  item: Item;
  children?: ReactNode;
}) {
  const { purchased, bag, addToBag } = useStore();
  const status = effectiveStatus(item, purchased);
  const inBag = bag.includes(item.id);
  return (
    <article className={`item-row is-${status}`}>
      <a
        className="item-row-link"
        href={`#/product/${item.id}`}
        aria-label={`${item.brand} ${item.name}, ${statusLabel[status]}`}
      >
        <ItemCrop outfit={outfit} item={item} className="item-row-image" />
        <div className="item-row-body">
          <span className="item-brand">{item.brand}</span>
          <strong>{item.name}</strong>
          <span className="item-meta">
            Size {item.size} · {item.condition}
          </span>
          <span className="item-price">
            <b>{money(item.price)}</b>
            {item.retail > 0 && <s>{money(item.retail)}</s>}
          </span>
          <StatusBadge status={status} />
        </div>
      </a>
      {children ??
        (status === "available" && !outfit.mine && (
          <button
            className="quick-add"
            type="button"
            disabled={inBag}
            onClick={() => addToBag(item.id)}
          >
            {inBag ? "In bag" : "Add to bag"}
          </button>
        ))}
    </article>
  );
}

/** Like button with count, for outfit posts. Guests are asked to log in. */
export function LikeButton({ outfitId, className = "" }: { outfitId: string; className?: string }) {
  const { liked, likeCounts, toggleLike } = useStore();
  const on = liked.has(outfitId);
  const count = likeCounts.get(outfitId) ?? 0;
  return (
    <button
      type="button"
      className={`like-button ${on ? "is-liked" : ""} ${className}`}
      aria-pressed={on}
      aria-label={`${on ? "Unlike" : "Like"} this look, ${count} ${count === 1 ? "like" : "likes"}`}
      onClick={(e) => {
        e.preventDefault();
        toggleLike(outfitId);
      }}
    >
      <Icon.Heart filled={on} size={18} />
      <span>{count}</span>
    </button>
  );
}
