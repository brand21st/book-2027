"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { Photo } from "../../api/src/types.ts";
import Icon from "./Icon";
import StayPhoto from "./StayPhoto";

/** One large photo with four beside it. On phones the same photos become a swipeable strip. */
export default function Gallery({ photos, name }: { photos: Photo[]; name: string }) {
  const [at, setAt] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const shots = photos ?? [];
  const many = shots.length > 1;
  const current = shots[at] ?? shots[0];

  const open = (i: number, from: HTMLButtonElement) => { opener.current = from; setAt(i); viewer.current?.showModal(); };
  const move = (by: number) => {
    if (shots.length < 2) return;
    setAt((i) => (i + by + shots.length) % shots.length);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    move(e.key === "ArrowLeft" ? -1 : 1);
  };

  if (!current) return null;
  return (
    <div className="d-gallery">
      <ul className="d-strip" data-count={Math.min(shots.length, 5)}>
        {shots.map((photo, i) => (
          <li key={photo.src}>
            <button type="button" aria-label={`Open photo ${i + 1} of ${shots.length}: ${photo.caption}`} onClick={(e) => open(i, e.currentTarget)}>
              <StayPhoto photo={photo} sizes={i === 0 ? "(max-width: 760px) 100vw, 660px" : "(max-width: 760px) 100vw, 330px"} priority={i === 0} />
            </button>
          </li>
        ))}
      </ul>
      {many && <button type="button" className="d-all" onClick={(e) => open(0, e.currentTarget)}><Icon name="grid" size={16} />Show all photos</button>}

      <dialog ref={viewer} className="d-viewer" aria-label={`Photos of ${name}`} onKeyDown={onKeyDown} onClose={() => opener.current?.focus({ preventScroll: true })}>
        <div className="d-viewer-top">
          <span>{at + 1} of {shots.length}</span>
          <button type="button" autoFocus onClick={() => viewer.current?.close()}>Close</button>
        </div>
        <div className="d-stage"><StayPhoto key={current.src} photo={{ ...current, alt: `${name}: ${current.alt}` }} sizes="100vw" /></div>
        <div className="d-viewer-foot">
          {many && <button type="button" aria-label="Previous photo" onClick={() => move(-1)}><Icon name="left" size={18} /></button>}
          <p aria-live="polite">{current.caption}</p>
          {many && <button type="button" aria-label="Next photo" onClick={() => move(1)}><Icon name="right" size={18} /></button>}
        </div>
      </dialog>
    </div>
  );
}
