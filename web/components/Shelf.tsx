"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";

/** A row that scrolls sideways by touch, wheel, keyboard or its two buttons. */
export default function Shelf({ id, title, note, href, children }: { id: string; title: string; note?: string; href?: string; children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const look = () => setEnds({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    look();
    el.addEventListener("scroll", look, { passive: true });
    const size = new ResizeObserver(look);
    size.observe(el);
    return () => { el.removeEventListener("scroll", look); size.disconnect(); };
  }, []);

  const move = (direction: number) => {
    const el = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: calm ? "auto" : "smooth" });
  };
  return (
    <section className="shelf" aria-labelledby={id}>
      <div className="shelf-head">
        <div>
          <h2 id={id}>{href ? <Link href={href}>{title}<i><Icon name="arrow" size={14} /></i></Link> : title}</h2>
          {note && <p className="quiet">{note}</p>}
        </div>
        {!(ends.start && ends.end) && (
          <div className="shelf-tools">
            <button type="button" aria-label={`Scroll back: ${title}`} aria-disabled={ends.start} onClick={() => move(-1)}><Icon name="left" size={14} /></button>
            <button type="button" aria-label={`Scroll on: ${title}`} aria-disabled={ends.end} onClick={() => move(1)}><Icon name="right" size={14} /></button>
          </div>
        )}
      </div>
      <div className="track" ref={track}>{children}</div>
    </section>
  );
}
