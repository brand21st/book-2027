"use client";

import Link from "next/link";
import { useState } from "react";
import type { Photo } from "../../api/src/types.ts";
import Icon from "./Icon";
import StayPhoto from "./StayPhoto";

/**
 * Loads the photo on show, and the next one once someone reaches for it, so long pages stay light.
 * `at` is the photo chosen and `last` the one before it, which stays on show until the chosen one has loaded.
 */
export default function CardPhotos({ photos, name, href, preload = false }: { photos: Photo[]; name: string; href: string; preload?: boolean }) {
  const [{ at, last, asked, loaded }, setView] = useState({ at: 0, last: 0, asked: [0], loaded: [] as number[] });
  const [startX, setStartX] = useState<number | null>(null);
  const shown = loaded.includes(at) ? at : last;
  const many = photos.length > 1;
  const turned = (i: number, step: number) => (i + step + photos.length) % photos.length;
  const go = (step: number) => {
    if (many) setView((v) => ({ ...v, at: turned(v.at, step), last: v.loaded.includes(v.at) ? v.at : v.last, asked: [...v.asked, turned(v.at, step)] }));
  };
  const ready = (i: number) => setView((v) => ({ ...v, loaded: [...v.loaded, i] }));
  const next = turned(at, 1);
  const askNext = () => { if (many && !asked.includes(next)) setView((v) => ({ ...v, asked: [...v.asked, next] })); };
  return (
    <div className="card-art" onFocus={askNext} onPointerMove={(e) => { if (e.pointerType !== "touch") askNext(); }} onTouchStart={(e) => setStartX(e.touches[0]!.clientX)} onTouchEnd={(e) => {
      // Inside a sideways row a swipe already moves the row, so it only turns photos in a grid.
      const moved = startX === null || e.currentTarget.closest(".track") ? 0 : e.changedTouches[0]!.clientX - startX;
      if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
      setStartX(null);
    }}>
      {/* The card's name is the real link. This one just makes the photo clickable. */}
      <Link href={href} tabIndex={-1} aria-hidden="true">
        {photos.map((photo, i) => asked.includes(i) && <StayPhoto key={photo.src} photo={photo} sizes="(max-width: 760px) 60vw, 300px" preload={preload && i === 0} className={i === shown ? "shot now" : "shot"} onLoad={() => ready(i)} />)}
      </Link>
      {many && <>
        <button type="button" className="turn back" aria-label={`Previous photo of ${name}`} onClick={() => go(-1)}><Icon name="left" size={14} /></button>
        <button type="button" className="turn on" aria-label={`Next photo of ${name}`} onClick={() => go(1)}><Icon name="right" size={14} /></button>
        <span className="dots" aria-hidden="true">{photos.map((p, i) => <i key={p.src} className={i === at ? "now" : undefined} />)}</span>
      </>}
    </div>
  );
}
