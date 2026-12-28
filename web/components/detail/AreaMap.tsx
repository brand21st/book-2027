"use client";

import { useState } from "react";
import Icon from "../Icon";

const TILE = 256;
const NEAREST = 15, FURTHEST = 9;

/** Position in tiles at a zoom level (standard web map projection). */
function tileAt([lat, lng]: [number, number], zoom: number) {
  const n = 2 ** zoom, r = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n };
}

/** A still map of the area made of OpenStreetMap images, with zoom but no dragging. */
export default function AreaMap({ centre, place }: { centre: [number, number]; place: string }) {
  const [zoom, setZoom] = useState(13);
  const { x, y } = tileAt(centre, zoom);
  const tiles = [-1, 0, 1].flatMap((dy) => [-3, -2, -1, 0, 1, 2, 3].map((dx) => ({ x: Math.floor(x) + dx, y: Math.floor(y) + dy })));
  return (
    <div className="d-map" role="group" aria-label={`Map of the area around ${place}`}>
      <div className="d-tiles" aria-hidden="true">
        {tiles.map((t) => (
          // Map images are tiny and already the right size, so next/image would add nothing.
          <img key={`${zoom}/${t.x}/${t.y}`} src={`https://tile.openstreetmap.org/${zoom}/${t.x}/${t.y}.png`} alt="" width={TILE} height={TILE} loading="lazy"
            style={{ left: Math.round((t.x - x) * TILE), top: Math.round((t.y - y) * TILE) }} />
        ))}
      </div>
      <span className="d-pin" aria-hidden="true"><Icon name="home" size={22} /></span>
      <div className="d-zoom">
        <button type="button" aria-label="Zoom in" disabled={zoom === NEAREST} onClick={() => setZoom(zoom + 1)}>+</button>
        <button type="button" aria-label="Zoom out" disabled={zoom === FURTHEST} onClick={() => setZoom(zoom - 1)}>−</button>
      </div>
      <a className="d-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    </div>
  );
}
