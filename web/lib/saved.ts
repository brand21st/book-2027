"use client";

import { useSyncExternalStore } from "react";

const KEY = "otla_saved";
const listeners = new Set<() => void>();

const read = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}

/** Saved stays live in this browser. `ready` is false until the browser has been read. */
export function useSaved() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const slugs = raw ? raw.split(",") : [];
  const toggle = (slug: string) => {
    const now = read().split(",").filter(Boolean);
    try { localStorage.setItem(KEY, (now.includes(slug) ? now.filter((s) => s !== slug) : [...now, slug]).join(",")); } catch { return; }
    listeners.forEach((l) => l());
  };
  return { ready: raw !== null, slugs, toggle };
}
