"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { address, type Query } from "@/lib/query";

/** Changes parts of the address and leaves the rest. An empty value removes a part. */
export function useQuery() {
  const router = useRouter();
  return (changes: Query) => {
    const now = Object.fromEntries(new URLSearchParams(window.location.search));
    router.replace(address(window.location.pathname, { ...now, ...changes }), { scroll: false });
  };
}

/** A text box kept in the address. It also follows the address when something else changes it, such as "Clear filters". Text that isn't ready stays in the box and isn't sent. */
export function useQueryField(name: string, value: string, ready: (text: string) => boolean = () => true) {
  const setQuery = useQuery();
  const [text, setText] = useState(value);
  const [busy, start] = useTransition();
  const sent = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (busy || value === sent.current) return;
    sent.current = value;
    setText(value);
  }, [busy, value]);
  const send = (next: string) => {
    clearTimeout(timer.current);
    sent.current = next.trim();
    start(() => setQuery({ [name]: next.trim(), page: "" }));
  };
  const change = (next: string) => {
    setText(next);
    clearTimeout(timer.current);
    if (ready(next)) timer.current = setTimeout(() => send(next), 250);
  };
  return { text, busy, change, sendNow: () => send(text) };
}
