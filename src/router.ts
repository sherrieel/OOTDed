import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type Route =
  | { name: "discover" }
  | { name: "outfit"; id: string }
  | { name: "product"; id: string }
  | { name: "checkout"; id?: string }
  | { name: "order"; id: string }
  | { name: "sale"; id: string }
  | { name: "edit"; id: string }
  | { name: "board"; id: string; edit?: boolean }
  | { name: "saved"; id?: string }
  | { name: "profile"; id?: string }
  | { name: "bag" | "search" | "sell" | "orders" | "login" | "signup" };

export function parse(hash: string): Route {
  const [, name, id, extra] = hash.replace(/^#/, "").split("/");
  if (name === "outfit" && id) return { name: "outfit", id };
  if (name === "product" && id) return { name: "product", id };
  if (name === "checkout") return { name: "checkout", id };
  if (name === "order" && id) return { name: "order", id };
  if (name === "sale" && id) return { name: "sale", id };
  if (name === "edit" && id) return { name: "edit", id };
  if (name === "board" && id) return { name: "board", id, edit: extra === "edit" };
  if (name === "saved") return { name: "saved", id };
  if (name === "profile") return { name: "profile", id };
  if (
    name === "bag" ||
    name === "search" ||
    name === "sell" ||
    name === "orders" ||
    name === "login" ||
    name === "signup"
  )
    return { name };
  return { name: "discover" };
}

/** Hash router that restores the scroll position when going back (e.g. to the feed). */
export function useRoute() {
  const [hash, setHash] = useState(window.location.hash);
  const positions = useRef<Record<string, number>>({});
  const current = useRef(hash);

  useEffect(() => {
    const onChange = () => {
      positions.current[current.current] = window.scrollY;
      current.current = window.location.hash;
      setHash(window.location.hash);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, positions.current[hash] ?? 0);
  }, [hash]);

  return parse(hash);
}

export function goBack() {
  if (window.history.length > 1) window.history.back();
  else window.location.hash = "#/";
}
