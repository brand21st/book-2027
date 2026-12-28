import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import Header from "@/components/Header";
import Mark from "@/components/Mark";
import Toast from "@/components/Toast";
import { getPlaces, getSite, getUser } from "@/lib/api";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--body" });

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return { title: { default: site?.title ?? "Otla: stays with a front step", template: "%s | Otla" }, description: site?.description };
}

const todayInIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, found, site] = await Promise.all([getUser(), getPlaces(), getSite()]);
  const places = found.ok ? found.data.places : [];
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Suspense fallback={<header className="top" />}><Header tabs={site?.tabs ?? []} user={user} places={places} today={todayInIndia()} /></Suspense>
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
              {site && site.tabs.length > 0 && (
                <section>
                  <h2>Landscapes</h2>
                  <ul>{site.tabs.map(({ land, label }) => <li key={land}><Link href={`/?land=${land}`}>{label}</Link></li>)}</ul>
                </section>
              )}
              <section>
                <h2>Your trips</h2>
                <ul><li><Link href="/bookings">My bookings</Link></li><li><Link href="/saved">Saved stays</Link></li>{!user && <li><Link href="/signup">Create an account</Link></li>}</ul>
              </section>
              {site && site.footer.bookingSteps.length > 0 && (
                <section id="booking">
                  <h2>How booking works</h2>
                  <ol>{site.footer.bookingSteps.map((step) => <li key={step}>{step}</li>)}</ol>
                </section>
              )}
              {site && (site.contact.email || site.contact.phone) && (
                <section>
                  <h2>Contact</h2>
                  <ul>
                    {site.contact.email && <li><a href={`mailto:${site.contact.email}`}>{site.contact.email}</a></li>}
                    {site.contact.phone && <li><a href={`tel:${site.contact.phone.replace(/[^+\d]/g, "")}`}>{site.contact.phone}</a></li>}
                  </ul>
                </section>
              )}
            </div>
            <div className="foot-end">
              <p className="logo"><Mark size={22} />Otla</p>
              {site && <p>{site.footer.note}</p>}
            </div>
          </div>
        </footer>
        <Toast />
      </body>
    </html>
  );
}
