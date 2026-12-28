"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { clear, useMessage, type Message } from "@/lib/toast";

/** The box is always on the page, so screen readers notice when a message lands in it. */
export default function Toast() {
  const message = useMessage();
  return <div className="toast-at" role="status">{message && <Note key={message.id} {...message} />}</div>;
}

function Note({ text, link, undo }: Message) {
  const [over, setOver] = useState(false);
  const [focused, setFocused] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const from = useRef<HTMLElement | null>(null);
  const waiting = over || focused;

  useEffect(() => {
    if (waiting) return;
    const timer = setTimeout(clear, 5000);
    return () => clearTimeout(timer);
  }, [waiting]);

  // The box is last on the page, too far to reach by keyboard in five seconds.
  // So the next Tab goes to the message, and Tab again goes back to where the person was.
  useEffect(() => {
    from.current = document.activeElement as HTMLElement | null;
    let visited = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const action = box.current?.querySelector<HTMLElement>("a, button");
      if (!action) return;
      if (document.activeElement === action) {
        if (from.current?.isConnected && from.current !== document.body) { e.preventDefault(); from.current.focus(); }
      } else if (!visited && !e.shiftKey && document.activeElement === from.current) {
        e.preventDefault(); visited = true; action.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="toast" ref={box} onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
      <span>{text}</span>
      {link && <Link href={link.href} onClick={clear}>{link.label}</Link>}
      {undo && <button type="button" onClick={() => { undo(); from.current?.focus(); clear(); }}>Undo</button>}
    </div>
  );
}
