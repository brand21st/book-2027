import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { MyBooking } from "../../../api/src/types.ts";
import CancelBooking from "@/components/CancelBooking";
import PhoneNumber from "@/components/PhoneNumber";
import StayPhoto from "@/components/StayPhoto";
import { getMyBookings, getMyPhone } from "@/lib/api";
import { plural, rupees, shortDate } from "@/lib/format";

export const metadata: Metadata = { title: "My bookings" };

const GROUPS: { title: string; has: MyBooking["status"][] }[] = [
  { title: "Coming up", has: ["current", "upcoming"] },
  { title: "Past stays", has: ["past"] },
  { title: "Cancelled", has: ["cancelled"] },
];

export default async function BookingsPage() {
  const [result, phone] = await Promise.all([getMyBookings(), getMyPhone()]);
  if (!result.ok && result.status === 401) redirect("/login?next=/bookings");
  return (
    <div className="wrap stay">
      <h1>My bookings</h1>
      {!result.ok ? <p className="notice" role="alert">{result.error}</p>
        : result.data.bookings.length === 0 ? <div className="empty"><p>You haven't booked anything yet. When you do, your dates and reference will be here.</p><Link className="button" href="/#stays">Find a stay</Link></div>
        : GROUPS.map(({ title, has }) => {
          const group = result.data.bookings.filter((b) => has.includes(b.status));
          return group.length > 0 && (
            <section key={title} className="trips">
              <h2>{title}</h2>
              <ul>{group.map((b) => (
                <li key={b.reference} className={`trip ${b.status}`}>
                  <div className="trip-art"><StayPhoto photo={b.listing.cover} sizes="220px" /></div>
                  <div className="trip-body">
                    <h3><Link href={`/stays/${b.listing.slug}`}>{b.listing.name}</Link></h3>
                    <p>{b.listing.place}, {b.listing.state}</p>
                    <p><strong>{shortDate(b.checkIn)} to {shortDate(b.checkOut)} {b.checkOut.slice(0, 4)}</strong>, {plural(b.nights, "night")}, {plural(b.guests, "guest")}</p>
                    {b.status === "current" && <p>You're staying here now.</p>}
                    {b.status === "upcoming" && <CancelBooking reference={b.reference} name={b.listing.name} />}
                  </div>
                  <div className="trip-side"><strong>{rupees(b.total)}</strong>{b.discount > 0 && <span className="quiet">You saved {rupees(b.discount)}</span>}<span className="quiet">{b.reference}</span></div>
                </li>
              ))}</ul>
            </section>
          );
        })}
      {phone.ok && (phone.data.phone || phone.data.available) && <PhoneNumber {...phone.data} />}
    </div>
  );
}
