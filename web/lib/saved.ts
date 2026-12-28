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

/** Saves or removes a stay, and says which. "failed" means the browser refused to store it. */
export function flip(slug: string): "saved" | "removed" | "failed" {
  const now = read().split(",").filter(Boolean), had = now.includes(slug);
  try { localStorage.setItem(KEY, (had ? now.filter((s) => s !== slug) : [...now, slug]).join(",")); } catch { return "failed"; }
  listeners.forEach((l) => l());
  return had ? "removed" : "saved";
}

/** Saved stays live in this browser. `ready` is false until the browser has been read. */
export function useSaved() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const slugs = raw ? raw.split(",") : [];
  return { ready: raw !== null, slugs, toggle: flip };
}
