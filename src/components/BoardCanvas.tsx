import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { BoardElement } from "../board";
import { itemById, outfitById, photoUrl } from "../data";
import { ItemCrop } from "./ui";

type Mode = "move" | "resize" | "rotate";
interface Gesture {
  id: string;
  mode: Mode;
  start: BoardElement;
  px: number;
  py: number;
  cx: number;
  cy: number;
  dist: number;
  angle: number;
  moved: boolean;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const deg = (rad: number) => (rad * 180) / Math.PI;

/** What an element shows; null when its listing no longer exists. */
function Art({ el, onLoad }: { el: BoardElement; onLoad: () => void }) {
  if (el.kind === "image")
    return (
      <img src={el.image} alt="Inspiration" draggable={false} onLoad={onLoad} loading="lazy" />
    );
  if (el.kind === "outfit") {
    const o = el.ref ? outfitById(el.ref) : undefined;
    return o ? (
      <img
        src={photoUrl(o.image)}
        alt={`${o.occasion} look by ${o.seller}`}
        draggable={false}
        onLoad={onLoad}
        loading="lazy"
      />
    ) : null;
  }
  const found = el.ref ? itemById(el.ref) : undefined;
  return found ? <ItemCrop outfit={found.outfit} item={found.item} className="board-crop" /> : null;
}

const exists = (el: BoardElement) =>
  el.kind === "image"
    ? !!el.image
    : el.kind === "outfit"
      ? !!outfitById(el.ref ?? "")
      : !!itemById(el.ref ?? "");

/**
 * A moodboard canvas. Read-only it is a collage (looks and pieces link to their listings);
 * editable, elements can be dragged, resized and rotated with touch or mouse. onChange fires
 * during a gesture, onCommit once it ends (that is when changes are saved).
 */
export function BoardCanvas({
  elements,
  background,
  editable = false,
  linked = false,
  selected = null,
  onSelect,
  onChange,
  onCommit,
  label,
}: {
  elements: BoardElement[];
  background: string;
  editable?: boolean;
  /** In view mode, looks and pieces open their listing when tapped. */
  linked?: boolean;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onChange?: (elements: BoardElement[]) => void;
  onCommit?: (elements: BoardElement[]) => void;
  label: string;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const latest = useRef(elements);
  latest.current = elements;
  const gesture = useRef<Gesture | null>(null);
  const nodes = useRef(new Map<string, HTMLElement>());
  // Height of the selected element, so its handles can be drawn on a layer above everything.
  const [selHeight, setSelHeight] = useState(0);
  const [, remeasure] = useState(0);
  useLayoutEffect(() => {
    const node = selected ? nodes.current.get(selected) : undefined;
    setSelHeight(node ? node.offsetHeight : 0);
  });

  const update = (id: string, patch: Partial<BoardElement>) =>
    latest.current.map((e) => (e.id === id ? { ...e, ...patch } : e));

  function start(e: ReactPointerEvent, el: BoardElement, mode: Mode) {
    if (!editable || e.button > 0) return;
    e.preventDefault();
    e.stopPropagation();
    onSelect?.(el.id);
    const rect = canvas.current!.getBoundingClientRect();
    const cx = rect.left + (el.x / 100) * rect.width;
    const cy = rect.top + (el.y / 100) * rect.height;
    gesture.current = {
      id: el.id,
      mode,
      start: el,
      px: e.clientX,
      py: e.clientY,
      cx,
      cy,
      dist: Math.max(1, Math.hypot(e.clientX - cx, e.clientY - cy)),
      angle: deg(Math.atan2(e.clientY - cy, e.clientX - cx)),
      moved: false,
    };
    const move = (ev: PointerEvent) => {
      const g = gesture.current;
      if (!g) return;
      if (!g.moved && Math.hypot(ev.clientX - g.px, ev.clientY - g.py) < 3) return;
      g.moved = true;
      let patch: Partial<BoardElement>;
      if (g.mode === "move") {
        patch = {
          x: clamp(g.start.x + ((ev.clientX - g.px) / rect.width) * 100, -20, 120),
          y: clamp(g.start.y + ((ev.clientY - g.py) / rect.height) * 100, -20, 120),
        };
      } else if (g.mode === "resize") {
        const d = Math.hypot(ev.clientX - g.cx, ev.clientY - g.cy);
        patch = { w: clamp((g.start.w * d) / g.dist, 8, 100) };
      } else {
        let r = g.start.rotation + deg(Math.atan2(ev.clientY - g.cy, ev.clientX - g.cx)) - g.angle;
        r = ((r + 540) % 360) - 180;
        if (Math.abs(r) < 4) r = 0; // a gentle snap back to straight
        patch = { rotation: r };
      }
      // Two decimals: exactly what the database stores, so the layout never shifts on reload.
      const rounded = Object.fromEntries(
        Object.entries(patch).map(([k, v]) => [k, Math.round((v as number) * 100) / 100]),
      );
      onChange?.(update(g.id, rounded));
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      const g = gesture.current;
      gesture.current = null;
      if (g?.moved) onCommit?.(latest.current);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function keys(e: KeyboardEvent, el: BoardElement) {
    const step = e.shiftKey ? 5 : 1;
    const patch: Partial<BoardElement> | null =
      e.key === "ArrowLeft"
        ? { x: el.x - step }
        : e.key === "ArrowRight"
          ? { x: el.x + step }
          : e.key === "ArrowUp"
            ? { y: el.y - step }
            : e.key === "ArrowDown"
              ? { y: el.y + step }
              : e.key === "+" || e.key === "="
                ? { w: clamp(el.w + 2, 8, 100) }
                : e.key === "-"
                  ? { w: clamp(el.w - 2, 8, 100) }
                  : null;
    if (!patch) return;
    e.preventDefault();
    const next = update(el.id, patch);
    onChange?.(next);
    onCommit?.(next);
  }

  const shown = elements.filter(exists);

  return (
    <div
      ref={canvas}
      className={`board-canvas ${editable ? "is-editing" : ""}`}
      style={{ background }}
      role={editable ? "application" : "img"}
      aria-label={label}
      onPointerDown={() => editable && onSelect?.(null)}
    >
      {shown.map((el) => {
        const href =
          linked && !editable && el.kind !== "image"
            ? el.kind === "outfit"
              ? `#/outfit/${el.ref}`
              : `#/product/${el.ref}`
            : undefined;
        const isSel = editable && selected === el.id;
        const Tag = href ? "a" : "div";
        return (
          <Tag
            key={el.id}
            ref={(node: HTMLElement | null) => {
              if (node) nodes.current.set(el.id, node);
              else nodes.current.delete(el.id);
            }}
            href={href}
            className={`board-el kind-${el.kind} ${isSel ? "is-selected" : ""}`}
            style={{
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              zIndex: el.z,
              transform: `translate(-50%, -50%) rotate(${el.rotation}deg)`,
            }}
            tabIndex={editable ? 0 : undefined}
            aria-label={
              editable
                ? `${el.kind === "image" ? "Inspiration image" : el.kind === "outfit" ? "Look" : "Piece"}: drag to move, arrow keys to nudge`
                : undefined
            }
            onPointerDown={(e: ReactPointerEvent) => start(e, el, "move")}
            onFocus={() => editable && onSelect?.(el.id)}
            onKeyDown={(e: KeyboardEvent) => editable && keys(e, el)}
          >
            <Art el={el} onLoad={() => remeasure((n) => n + 1)} />
          </Tag>
        );
      })}
      {(() => {
        const el = editable ? shown.find((e) => e.id === selected) : undefined;
        if (!el || !selHeight) return null;
        // Outline and handles for the selected element, drawn above every element so they are
        // never covered, while the element itself keeps its place in the layer order.
        return (
          <div
            className="board-selection"
            style={{
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: selHeight,
              transform: `translate(-50%, -50%) rotate(${el.rotation}deg)`,
            }}
          >
            <span
              className="board-handle rotate"
              aria-hidden
              title="Rotate"
              onPointerDown={(e) => start(e, el, "rotate")}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
              </svg>
            </span>
            <span
              className="board-handle resize"
              aria-hidden
              title="Resize"
              onPointerDown={(e) => start(e, el, "resize")}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 20h6v-6M20 20l-8-8M10 4H4v6M4 4l8 8" />
              </svg>
            </span>
          </div>
        );
      })()}
    </div>
  );
}
