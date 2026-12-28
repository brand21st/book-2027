import { useSyncExternalStore } from "react";

export interface Message { text: string; link?: { label: string; href: string }; undo?: () => void }
type Shown = Message & { id: number };

let current: Shown | null = null;
let count = 0;
const listeners = new Set<() => void>();
const put = (next: Shown | null) => { current = next; listeners.forEach((l) => l()); };

/** Shows a short message at the bottom of the page, in place of any message already there. */
export const say = (message: Message) => put({ ...message, id: ++count });
export const clear = () => put(null);

export function useMessage() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => current, () => null);
}
