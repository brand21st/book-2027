import Link from "next/link";
import type { ListingCard } from "../../api/src/types.ts";
import { dateRange, isLoved, plural, ratingText, rupees } from "@/lib/format";
import { cardHref } from "@/lib/offer";
import CardPhotos from "./CardPhotos";
import Icon from "./Icon";
import SaveButton from "./SaveButton";

/** The price is the whole price for the dates shown, and the link opens the stay with those dates. */
export default function StayCard({ stay, guests, badge = true, preload = false }: { stay: ListingCard; guests?: string; badge?: boolean; preload?: boolean }) {
  const href = cardHref(stay, guests);
  const { checkIn, checkOut, nights, total } = stay.offer;
  return (
    <article className="card">
      <CardPhotos photos={stay.photos?.length ? stay.photos : stay.cover ? [stay.cover] : []} name={stay.name} href={href} preload={preload} />
      {badge && isLoved(stay) && <span className="badge">Loved by guests</span>}
      <SaveButton slug={stay.slug} name={stay.name} />
      <div className="card-top">
        <h3><Link href={href}>{stay.name}</Link></h3>
        {stay.rating === null ? <span className="rate">{ratingText(null)}</span> : (
          <span className="rate"><Icon name="star" size={11} /><span className="hide">Rated {ratingText(stay.rating)} from {plural(stay.reviewCount, "review")}</span><span aria-hidden="true">{ratingText(stay.rating)} ({stay.reviewCount})</span></span>
        )}
      </div>
      <p>{stay.kind} in {stay.place}</p>
      <p>Sleeps {stay.guests} · {plural(stay.bedrooms, "bedroom")}</p>
      <p><strong>{rupees(total)}</strong> for {plural(nights, "night")}</p>
      {checkIn && checkOut && <p>{dateRange(checkIn, checkOut)}</p>}
    </article>
  );
}
