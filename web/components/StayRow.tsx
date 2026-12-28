"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import type { ListingCard } from "../../api/src/types.ts";
import { loved } from "@/lib/filters";
import { dateRange, plural, rupees } from "@/lib/format";
import { cardHref } from "@/lib/offer";
import Icon, { amenityIcon } from "./Icon";
import SaveButton from "./SaveButton";
import StayPhoto from "./StayPhoto";

const SHOWN = 3;

/** A wide result: photos on the left, what matters for choosing on the right. */
export default function StayRow({ stay, guests, order }: { stay: ListingCard; guests?: string; order: number }) {
  const [all, setAll] = useState(false);
  const href = cardHref(stay, guests);
  const { checkIn, checkOut, nights, total } = stay.offer;
  const amenities = stay.amenities ?? [];
  const extra = amenities.length - SHOWN;
  return (
    <article className="stay-row" data-slug={stay.slug} style={{ "--i": Math.min(order, 5) } as CSSProperties}>
      <RowPhotos stay={stay} href={href} first={order === 0} />
      <div className="r-body">
        <div className="r-head">
          <div>
            <h2><Link href={href}>{stay.name}</Link></h2>
            <p className="quiet">{stay.kind} in {stay.place}, {stay.state}</p>
          </div>
          <SaveButton slug={stay.slug} name={stay.name} />
        </div>
        <p className="r-rate">{stay.rating === null ? "No reviews yet" : <><strong><Icon name="star" size={13} /><span className="hide">Rated </span>{stay.rating.toFixed(1)}</strong>{plural(stay.reviewCount, "review")}</>}{loved(stay) && <em>Loved by guests</em>}</p>
        <p className="r-way"><Icon name="pin" size={17} />{stay.arrival.time} from {stay.arrival.from}</p>
        <p className="quiet">Sleeps {stay.guests}, {plural(stay.bedrooms, "bedroom")}, {plural(stay.baths, "bathroom")}</p>
        <ul className="r-has">
          {(all ? amenities : amenities.slice(0, SHOWN)).map((a) => <li key={a}><Icon name={amenityIcon(a)} size={18} />{a}</li>)}
          {extra > 0 && <li><button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show less" : `${extra} more`}</button></li>}
        </ul>
        <div className="r-foot">
          <p><strong>{rupees(total)}</strong> for {plural(nights, "night")}{checkIn && checkOut && <span>{dateRange(checkIn, checkOut)}</span>}<small>{rupees(stay.price)} a night before fees</small></p>
          <div>
            <Link className="button second" href={href} aria-label={`View ${stay.name}`}>View stay</Link>
            <Link className="button" href={`${href}#reserve`} aria-label={`Reserve ${stay.name}`}>Reserve<Icon name="arrow" size={16} /></Link>
          </div>
        </div>
      </div>
    </article>
  );
}

function RowPhotos({ stay, href, first }: { stay: ListingCard; href: string; first: boolean }) {
  const photos = stay.photos.length ? stay.photos : [stay.cover];
  const [{ at, was }, setView] = useState({ at: 0, was: 0 });
  const [startX, setStartX] = useState<number | null>(null);
  const show = (next: number) => setView((v) => (v.at === next ? v : { at: next, was: v.at }));
  const go = (step: number) => setView((v) => ({ at: (v.at + step + photos.length) % photos.length, was: v.at }));
  const sizes = "(max-width: 760px) 92vw, 400px";
  return (
    <div className="r-photos">
      <div className="r-main" onTouchStart={(e) => setStartX(e.touches[0]!.clientX)} onTouchEnd={(e) => {
        const moved = startX === null ? 0 : e.changedTouches[0]!.clientX - startX;
        if (photos.length > 1 && Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
        setStartX(null);
      }}>
        {/* The stay's name is the real link. The last photo stays underneath while the next one fades in. */}
        <Link href={href} tabIndex={-1} aria-hidden="true">
          {was !== at && <StayPhoto key={`${was}-under`} photo={photos[was]!} sizes={sizes} />}
          <span key={at} className={was === at ? undefined : "r-fade"}><StayPhoto photo={photos[at]!} sizes={sizes} preload={first && at === 0} /></span>
        </Link>
        {photos.length > 1 && <>
          <button type="button" className="turn back" aria-label={`Previous photo of ${stay.name}`} onClick={() => go(-1)}><Icon name="left" size={16} /></button>
          <button type="button" className="turn on" aria-label={`Next photo of ${stay.name}`} onClick={() => go(1)}><Icon name="right" size={16} /></button>
        </>}
      </div>
      {photos.length > 1 && (
        <div className="r-strip">
          {photos.slice(0, 5).map((p, i) => (
            <button key={p.src} type="button" aria-label={`Photo ${i + 1} of ${stay.name}`} aria-pressed={i === at} onClick={() => show(i)}><StayPhoto photo={{ ...p, alt: "" }} sizes="120px" /></button>
          ))}
        </div>
      )}
    </div>
  );
}
