"use client";

import { useEffect, useRef, useState } from "react";

const SECTIONS = [["photos", "Photos"], ["there", "Amenities"], ["availability", "Dates"], ["reviews", "Reviews"], ["location", "Location"], ["host", "Host"]] as const;

/** Slides in once the photos have scrolled past. */
export default function SectionNav() {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState("photos");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    // The current section is the last one whose top has passed just under this bar.
    const mark = () => {
      const passed = SECTIONS.filter(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 120);
      setCurrent(passed.at(-1)?.[0] ?? "photos");
      setShown((document.getElementById("photos")?.getBoundingClientRect().bottom ?? 1) < 0);
    };
    mark();
    window.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    return () => { window.removeEventListener("scroll", mark); window.removeEventListener("resize", mark); };
  }, []);

  // Keeps the marked link in view where the bar itself scrolls sideways.
  useEffect(() => {
    const link = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (link) nav.current?.scrollTo({ left: link.offsetLeft - 40 });
  }, [current]);

  return (
    <nav ref={nav} className="d-nav" aria-label="On this page" hidden={!shown}>
      <div className="wrap">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={id === current ? "location" : undefined}>{label}</a>)}</div>
    </nav>
  );
}
