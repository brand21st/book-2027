import Link from "next/link";
import type { ListingCard } from "../../api/src/types.ts";
import { isLoved, nightsBetween, plural, ratingText, rupees } from "@/lib/format";
import CardPhotos from "./CardPhotos";
import Icon from "./Icon";
import SaveButton from "./SaveButton";

/** Prices are nightly rate × nights, for the searched dates or for two nights. Fees are shown on the stay's page. */
export default function StayCard({ stay, query = "" }: { stay: ListingCard; query?: string }) {
  const href = `/stays/${stay.slug}${query && `?${query}`}`;
  const trip = new URLSearchParams(query);
  const nights = nightsBetween(trip.get("checkIn"), trip.get("checkOut")) || 2;
  return (
    <article className="card">
      <CardPhotos photos={stay.photos?.length ? stay.photos : stay.cover ? [stay.cover] : []} name={stay.name} href={href} />
      {isLoved(stay) && <span className="badge">Loved by guests</span>}
      <SaveButton slug={stay.slug} name={stay.name} />
      <h3><Link href={href}>{stay.name}</Link></h3>
      <p>{stay.kind} in {stay.place}</p>
      <p>{rupees(stay.price * nights)} for {plural(nights, "night")} · <span className="rate"><Icon name="star" size={11} />{stay.rating !== null && <span className="hide">Rated </span>}{ratingText(stay.rating)}</span></p>
    </article>
  );
}
