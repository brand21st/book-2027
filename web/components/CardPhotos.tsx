"use client";

import Link from "next/link";
import { useState } from "react";
import type { Photo } from "../../api/src/types.ts";
import Icon from "./Icon";
import StayPhoto from "./StayPhoto";

/** Only the photo on show is loaded, so long pages stay light. */
export default function CardPhotos({ photos, name, href, preload = false }: { photos: Photo[]; name: string; href: string; preload?: boolean }) {
  const [at, setAt] = useState(0);
  const [startX, setStartX] = useState<number | null>(null);
  const photo = photos[at] ?? photos[0];
  const many = photos.length > 1;
  const go = (step: number) => { if (many) setAt((i) => (i + step + photos.length) % photos.length); };
  return (
    <div className="card-art" onTouchStart={(e) => setStartX(e.touches[0]!.clientX)} onTouchEnd={(e) => {
      // Inside a sideways row a swipe already moves the row, so it only turns photos in a grid.
      const moved = startX === null || e.currentTarget.closest(".track") ? 0 : e.changedTouches[0]!.clientX - startX;
      if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
      setStartX(null);
    }}>
      {/* The card's name is the real link. This one just makes the photo clickable. */}
      <Link href={href} tabIndex={-1} aria-hidden="true">{photo && <StayPhoto photo={photo} sizes="(max-width: 760px) 60vw, 300px" preload={preload && at === 0} />}</Link>
      {many && <>
        <button type="button" className="turn back" aria-label={`Previous photo of ${name}`} onClick={() => go(-1)}><Icon name="left" size={14} /></button>
        <button type="button" className="turn on" aria-label={`Next photo of ${name}`} onClick={() => go(1)}><Icon name="right" size={14} /></button>
        <span className="dots" aria-hidden="true">{photos.map((p, i) => <i key={p.src} className={i === at ? "now" : undefined} />)}</span>
      </>}
    </div>
  );
}
