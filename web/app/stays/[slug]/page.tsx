import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import BookingPanel, { Availability, BookingBar, BookingProvider } from "@/components/BookingPanel";
import AreaMap from "@/components/detail/AreaMap";
import Amenities from "@/components/detail/Amenities";
import Reviews from "@/components/detail/Reviews";
import SectionNav from "@/components/detail/SectionNav";
import ShareButton from "@/components/detail/ShareButton";
import Gallery from "@/components/Gallery";
import Icon, { amenityIcon } from "@/components/Icon";
import SaveButton from "@/components/SaveButton";
import StayCard from "@/components/StayCard";
import StayPhoto from "@/components/StayPhoto";
import { getListing, getUser } from "@/lib/api";
import { addDays, isLoved, landNames, plural, ratingText } from "@/lib/format";
import { datesGone } from "@/lib/taken";
import "./detail.css";

const load = cache(getListing);
type Props = PageProps<"/stays/[slug]">;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const result = await load((await params).slug, tripOf(await searchParams));
  return result.ok ? { title: `${result.data.name}, ${result.data.place}`, description: result.data.summary } : { title: "Stay" };
}

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && addDays(v, 0) === v;

/** The searched dates and guests, for the similar stays. Anything malformed is left out, so the page still opens. */
function tripOf({ checkIn, checkOut, guests }: Awaited<Props["searchParams"]>) {
  const trip = new URLSearchParams();
  if (isDate(checkIn) && isDate(checkOut)) { trip.set("checkIn", checkIn); trip.set("checkOut", checkOut); }
  const party = Number(guests);
  if (Number.isInteger(party) && party >= 1 && party <= 20) trip.set("guests", String(party));
  return trip.toString();
}

export default async function StayPage({ params, searchParams }: Props) {
  const [{ slug }, query, user] = await Promise.all([params, searchParams, getUser()]);
  const trip = tripOf(query);
  const result = await load(slug, trip);
  if (!result.ok) {
    if (result.status === 404) notFound();
    return <div className="wrap"><p className="notice" role="alert">{result.error}</p></div>;
  }
  const stay = result.data;
  const { checkIn, checkOut } = query;
  // Only carry dates over from the search if they're still bookable here.
  const usable = isDate(checkIn) && isDate(checkOut) && checkIn >= stay.today && checkOut > checkIn && checkOut <= addDays(checkIn, stay.maxNights)
    && !datesGone(stay.booked, checkIn, checkOut);
  const guests = Math.min(Math.max(Math.trunc(Number(query.guests)) || 1, 1), stay.guests);

  const { host } = stay;
  const years = Number(stay.today.slice(0, 4)) - host.since;
  const lead = stay.amenities.find((a) => /included/i.test(a)) ?? stay.amenities.find((a) => /^Wi-Fi, \d/.test(a)) ?? stay.amenities[0]!;
  const others = stay.amenities.filter((a) => a !== lead);
  // Beds are shared out evenly, with any extra in the first rooms.
  const rooms = Array.from({ length: stay.bedrooms }, (_, i) => Math.floor(stay.beds / stay.bedrooms) + (i < stay.beds % stay.bedrooms ? 1 : 0));
  const bedroom = stay.photos.find((p) => /sleep|the bedroom/i.test(p.caption));

  return (
    <BookingProvider slug={stay.slug} price={stay.price} maxGuests={stay.guests} maxNights={stay.maxNights} today={stay.today} booked={stay.booked} user={user}
      initial={{ checkIn: usable ? checkIn : "", checkOut: usable ? checkOut : "", guests }}>
      <SectionNav />
      <div className="wrap stay d">
        <header className="d-head">
          <h1>{stay.name}</h1>
          <div className="d-actions"><ShareButton name={stay.name} /><SaveButton slug={stay.slug} name={stay.name} text /></div>
        </header>
        <section id="photos" aria-label="Photos"><Gallery photos={stay.photos} name={stay.name} /></section>

        <div className="d-cols">
          <div className="d-main">
            <section className="d-intro">
              <div>
                <h2>{stay.kind} in {stay.place}, {stay.state}</h2>
                <p>{[plural(stay.guests, "guest"), plural(stay.bedrooms, "bedroom"), plural(stay.beds, "bed"), plural(stay.baths, "bathroom")].join(" · ")}</p>
              </div>
              {stay.rating !== null && (
                <div className="d-band">
                  <p>{isLoved(stay) ? <><strong>Loved by guests</strong> Rated among the highest on Otla</> : <><strong>Guest rating</strong> From people who stayed here</>}</p>
                  <p><b>{stay.rating.toFixed(1)}</b><small>out of 5</small></p>
                  <a href="#reviews"><b>{stay.reviewCount}</b><small>{stay.reviewCount === 1 ? "review" : "reviews"}</small></a>
                </div>
              )}
            </section>
            <a className="d-hosted" href="#host">
              <span className="face" aria-hidden="true">{host.name.slice(0, 1)}</span>
              <span><strong>Hosted by {host.name}</strong><small>{years > 0 ? `${plural(years, "year")} hosting` : "New host"}</small></span>
            </a>
            <section>
              <ul className="d-points">
                <li><Icon name="pin" /><div><h3>{stay.arrival.time} from {stay.arrival.from}</h3><p>{stay.place}, {stay.state}</p></div></li>
                <li><Icon name={amenityIcon(lead)} /><div><h3>{lead}</h3><p>Also here: {others.slice(0, 2).map((a) => (/^[A-Z][a-z]/.test(a) && !/^Wi-Fi/.test(a) ? a[0]!.toLowerCase() + a.slice(1) : a)).join(", ")}</p></div></li>
                <li><Icon name="calendar" /><div><h3>Cancel up to the day before</h3><p>Nothing is charged when you reserve</p></div></li>
              </ul>
            </section>
            <section id="about">
              <h2 className="hide">About this place</h2>
              <p><strong>{stay.summary}</strong></p>
              {stay.about.map((p) => <p key={p}>{p}</p>)}
            </section>
            <section aria-labelledby="sleep">
              <h2 id="sleep">Where you'll sleep</h2>
              <ul className="d-rooms">
                {rooms.map((beds, i) => (
                  <li key={i}>
                    <div>{i === 0 && bedroom ? <StayPhoto photo={bedroom} sizes="(max-width: 760px) 60vw, 330px" /> : <Icon name="bed" size={40} />}</div>
                    <h3>{stay.bedrooms === 1 ? "Bedroom" : `Bedroom ${i + 1}`}</h3><p>{plural(beds, "bed")}</p>
                  </li>
                ))}
              </ul>
            </section>
            <section id="there"><h2>What this place offers</h2><Amenities items={stay.amenities} /></section>
            <section id="availability"><Availability place={stay.place} /></section>
          </div>
          <aside id="reserve" className="d-book" aria-label="Reserve this stay"><BookingPanel /></aside>
        </div>

        <section id="reviews"><Reviews rating={stay.rating} reviews={stay.reviews} loved={isLoved(stay)} /></section>

        <section id="location">
          <h2>Where you'll be</h2>
          <p>{stay.place}, {stay.state}</p>
          {stay.map && <><AreaMap centre={[stay.map.lat, stay.map.lng]} place={stay.place} /><p className="quiet">The map shows the area, not the exact house.</p></>}
          <div className="d-boxes">
            <div><h3>Getting there</h3><p>{stay.arrival.from}</p><p className="quiet">{stay.arrival.time}</p></div>
            <div><h3>More nearby</h3><p><Link href={`/?${new URLSearchParams({ place: stay.state })}`}>All stays in {stay.state}</Link></p><p><Link href={`/?land=${stay.land}`}>More {landNames[stay.land].toLowerCase()} stays</Link></p></div>
          </div>
        </section>

        <section id="host">
          <h2>Meet your host</h2>
          <div className="d-host">
            <div className="d-hostcard">
              <div><span className="face" aria-hidden="true">{host.name.slice(0, 1)}</span><strong>{host.name}</strong><small>Host</small></div>
              <dl>
                <div><dt>Reviews</dt><dd>{stay.reviewCount}</dd></div>
                <div><dt>Rating</dt><dd>{ratingText(stay.rating)}</dd></div>
                <div><dt>Hosting since</dt><dd>{host.since}</dd></div>
              </dl>
            </div>
            <div><h3>About {host.name}</h3><p>{host.note}</p></div>
          </div>
        </section>

        <section>
          <h2>Things to know</h2>
          <div className="d-know">
            <div><Icon name="calendar" /><h3>Cancelling</h3><p>You can cancel from My bookings up to the day before you arrive.</p></div>
            <div><Icon name="home" /><h3>House rules</h3><ul>{stay.rules.map((r) => <li key={r}>{r}</li>)}</ul></div>
            <div><Icon name="person" /><h3>Your stay</h3><p>Up to {plural(stay.guests, "guest")}.</p><p>Up to 30 nights at a time.</p></div>
          </div>
        </section>

        {stay.similar.length > 0 && <section aria-labelledby="more"><h2 id="more">More stays like this</h2><div className="cards">{stay.similar.map((s) => <StayCard key={s.slug} stay={s} guests={new URLSearchParams(trip).get("guests") ?? undefined} />)}</div></section>}
        <BookingBar />
      </div>
      <nav className="crumbs" aria-label="Breadcrumb"><ol className="wrap">
        <li><Link href="/">Otla</Link></li><li><Link href={`/?${new URLSearchParams({ place: stay.state })}`}>{stay.state}</Link></li><li aria-current="page">{stay.place}</li>
      </ol></nav>
    </BookingProvider>
  );
}
