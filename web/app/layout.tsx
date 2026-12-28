import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { LANDS } from "../../api/src/types.ts";
import Header from "@/components/Header";
import Mark from "@/components/Mark";
import { getPlaces, getUser } from "@/lib/api";
import { landNames } from "@/lib/format";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--body" });

export const metadata: Metadata = {
  title: { default: "Otla: stays with a front step", template: "%s | Otla" },
  description: "Homes across India to stay in, from the coast to the high hills. See real availability and the full price before you book.",
};

const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, found] = await Promise.all([getUser(), getPlaces()]);
  const places = found.ok ? found.data.places : [];
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Suspense fallback={<header className="top" />}><Header user={user} places={places} today={todayInIndia()} /></Suspense>
        <main id="main">{children}</main>
        <footer className="foot">
          <div className="wrap">
            {places.length > 0 && (
              <section className="foot-places" aria-labelledby="foot-places">
                <h2 id="foot-places">Stays by state</h2>
                <ul>{places.map((p) => <li key={p}><Link href={`/?${new URLSearchParams({ place: p })}`}>{p}</Link></li>)}</ul>
              </section>
            )}
            <div className="foot-cols">
              <section>
                <h2>Landscapes</h2>
                <ul>{LANDS.map((l) => <li key={l}><Link href={`/?land=${l}`}>{landNames[l]}</Link></li>)}</ul>
              </section>
              <section>
                <h2>Your trips</h2>
                <ul><li><Link href="/bookings">My bookings</Link></li><li><Link href="/saved">Saved stays</Link></li>{!user && <li><Link href="/signup">Create an account</Link></li>}</ul>
              </section>
              <section id="booking">
                <h2>How booking works</h2>
                <ol><li>Pick nights that are free on the calendar.</li><li>See the whole price, with cleaning and service fees.</li><li>Reserve. You can cancel up to the day before you arrive.</li></ol>
              </section>
            </div>
            <div className="foot-end">
              <p className="logo"><Mark size={22} />Otla</p>
              <p>Demo site. The homes, hosts and reviews are invented, and no payment is taken.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
