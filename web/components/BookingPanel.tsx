"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Booking, DateRange, Quote, User } from "../../api/src/types.ts";
import { call } from "@/lib/call";
import { nightsBetween, plural, rupees, shortDate } from "@/lib/format";
import { datesGone } from "@/lib/taken";
import { useFresh } from "@/lib/use-fresh";
import Calendar from "./Calendar";

interface Props { slug: string; price: number; maxGuests: number; maxNights: number; today: string; booked: DateRange[]; user: User | null; initial: { checkIn: string; checkOut: string; guests: number } }

/** One set of dates, guests and quote, shared by the calendar, the card and the phone bar. */
function useBookingState({ initial, ...stay }: Props) {
  const { slug } = stay;
  const router = useRouter();
  const [dates, setDates] = useState({ checkIn: initial.checkIn, checkOut: initial.checkOut });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);
  const [guests, setGuests] = useState(initial.guests);
  const [asked, setAsked] = useState(0); // Goes up to fetch the price again for the same dates.
  const { checkIn, checkOut } = dates;

  useEffect(() => {
    if (!checkIn || !checkOut) return;
    const stop = new AbortController();
    call<Quote>(`/api/listings/${slug}/quote?${new URLSearchParams({ checkIn, checkOut })}`, { signal: stop.signal })
      .then(setQuote)
      .catch((e: Error) => { if (!stop.signal.aborted) setError(e.message); });
    return () => stop.abort();
  }, [slug, checkIn, checkOut, asked]);

  const change = (nextIn: string, nextOut: string) => {
    setDates({ checkIn: nextIn, checkOut: nextOut });
    setQuote(null);
    setError("");
  };

  // Their own new booking would look like someone else's, so nothing is checked while sending or once done.
  const settled = sending || done !== null;
  useFresh(settled);
  const gone = !settled && datesGone(stay.booked, checkIn, checkOut);
  useEffect(() => {
    if (!gone) return;
    change("", "");
    setError("Some of those nights have just been taken. Please pick other dates.");
  }, [gone]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      setDone(await call<Booking>("/api/bookings", {
        method: "POST",
        json: { listing: slug, checkIn, checkOut, guests, total: quote?.total },
      }));
    } catch (e) {
      setError((e as Error).message);
      // A discount may have ended since the price was shown.
      setAsked((n) => n + 1);
    } finally {
      setSending(false);
      router.refresh(); // brings back the latest taken nights
    }
  }

  const again = () => { setDone(null); change("", ""); };
  return { ...stay, checkIn, checkOut, quote, error, sending, done, guests, setGuests, change, submit, again };
}

const Context = createContext<ReturnType<typeof useBookingState> | null>(null);
const useBooking = () => {
  const booking = use(Context);
  if (!booking) throw new Error("Booking parts must be inside BookingProvider");
  return booking;
};

export function BookingProvider({ children, ...props }: Props & { children: ReactNode }) {
  return <Context value={useBookingState(props)}>{children}</Context>;
}

export function Availability({ place }: { place: string }) {
  const { today, booked, maxNights, checkIn, checkOut, change, done } = useBooking();
  if (done) return <><h2>Your nights are held</h2><p>{shortDate(done.checkIn)} to {shortDate(done.checkOut)}</p></>;
  const nights = nightsBetween(checkIn, checkOut);
  return (
    <>
      <div>
        <h2>{nights ? `${plural(nights, "night")} in ${place}` : checkIn ? "Choose the day you leave" : "Choose your dates"}</h2>
        <p className="quiet">{nights ? `${shortDate(checkIn)} to ${shortDate(checkOut)}` : `Crossed-out nights are taken. Stays can be up to ${plural(maxNights, "night")}.`}</p>
      </div>
      <Calendar months={2} maxNights={maxNights} today={today} booked={booked} checkIn={checkIn} checkOut={checkOut} onChange={change} />
      {checkIn && <button type="button" className="link d-clear" onClick={() => change("", "")}>Clear dates</button>}
    </>
  );
}

const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });
const focusOn = (el: HTMLElement | null) => el?.focus();

export default function BookingPanel() {
  const { slug, price, maxGuests, maxNights, today, booked, user, change, checkIn, checkOut, quote, error, sending, done, guests, setGuests, submit, again } = useBooking();
  const [picking, setPicking] = useState(false);
  const dates = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!picking) return;
    const away = (e: PointerEvent) => { if (!dates.current?.contains(e.target as Node)) setPicking(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setPicking(false); opener.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [picking]);

  if (done) {
    return (
      <div className="panel done" role="status" tabIndex={-1} ref={focusOn}>
        <h2>Your nights are held</h2>
        <p>{done.name}, you're staying from {shortDate(done.checkIn)} to {shortDate(done.checkOut)} ({plural(done.nights, "night")}, {plural(done.guests, "guest")}).</p>
        <p className="reference">{done.reference}</p>
        <p>The total is {rupees(done.total)}, and nothing has been charged.{done.discount && ` You saved ${rupees(done.discount.amount)}.`}</p>
        <Link className="button" href="/bookings">See my bookings</Link>
        <button type="button" className="button second" onClick={again}>Book more nights</button>
      </div>
    );
  }

  // Brings them back to the same dates after logging in.
  const back = `/stays/${slug}?${new URLSearchParams({ checkIn, checkOut, guests: String(guests) })}#reserve`;
  const step = (by: number) => setGuests((n) => Math.min(Math.max(n + by, 1), maxGuests));

  return (
    <form className="panel" onSubmit={submit}>
      <h2>{quote ? <>{rupees(quote.total)} <small>for {plural(quote.nights, "night")}</small></> : <>{rupees(price)} <small>a night</small></>}</h2>
      <div className="d-pick">
        <div ref={dates}>
          <button type="button" ref={opener} className="d-dates" aria-expanded={picking} aria-controls="pick-dates" onClick={() => setPicking(!picking)}>
            <span>Check-in<strong>{checkIn ? shortDate(checkIn) : "Add date"}</strong></span>
            <span>Check-out<strong>{checkOut ? shortDate(checkOut) : "Add date"}</strong></span>
          </button>
          {picking && (
            <div className="d-pop" id="pick-dates" ref={bringIntoView}>
              <Calendar maxNights={maxNights} today={today} booked={booked} checkIn={checkIn} checkOut={checkOut} onChange={(a, b) => {
                change(a, b);
                if (b) { setPicking(false); opener.current?.focus(); }
              }} />
              {checkIn && <button type="button" className="link" onClick={() => change("", "")}>Clear dates</button>}
            </div>
          )}
        </div>
        <div className="d-guests" role="group" aria-label="Guests">
          <span>Guests<strong aria-live="polite">{plural(guests, "guest")}</strong></span>
          <button type="button" aria-label="One guest fewer" aria-disabled={guests <= 1} onClick={() => step(-1)}>−</button>
          <button type="button" aria-label="One guest more" aria-disabled={guests >= maxGuests} onClick={() => step(1)}>+</button>
        </div>
      </div>
      <p className="d-free">Free to cancel until the day before</p>
      {error && <p className="notice" role="alert">{error}</p>}
      {quote
        ? user
          ? <button className="button" disabled={sending}>{sending ? "Reserving…" : "Reserve"}</button>
          : <Link className="button" href={`/login?${new URLSearchParams({ next: back })}`}>Log in to reserve</Link>
        : checkOut && !error
          ? <button className="button" disabled>Checking the price…</button>
          : <button type="button" className="button" onClick={() => { setPicking(true); opener.current?.focus(); }}>{error ? "Choose other dates" : "Choose dates"}</button>}
      <p className="quiet d-note-end">You won't be charged.{user && ` Reserving as ${user.name}.`}</p>
      {quote && (
        <dl className="quote">
          <div><dt>{rupees(quote.nightly)} × {plural(quote.nights, "night")}</dt><dd>{rupees(quote.subtotal)}</dd></div>
          {quote.discount && <div className="saving"><dt>{quote.discount.label}</dt><dd>−{rupees(quote.discount.amount)}</dd></div>}
          <div><dt>Cleaning</dt><dd>{rupees(quote.cleaning)}</dd></div>
          <div><dt>Service fee</dt><dd>{rupees(quote.service)}</dd></div>
          <div className="total"><dt>Total</dt><dd>{rupees(quote.total)}</dd></div>
        </dl>
      )}
    </form>
  );
}

/** Phones only. Steps aside while the booking card itself is on screen. */
export function BookingBar() {
  const { price, quote, checkIn, checkOut, done } = useBooking();
  const [cardShown, setCardShown] = useState(false);

  useEffect(() => {
    const card = document.getElementById("reserve");
    if (!card) return;
    const watch = new IntersectionObserver(([entry]) => setCardShown(!!entry?.isIntersecting), { rootMargin: "0px 0px -35% 0px" });
    watch.observe(card);
    return () => watch.disconnect();
  }, []);

  if (done) return null;
  return (
    <div className="d-bar" role="region" aria-label="Price and booking" hidden={cardShown}>
      <p>{quote
        ? <><strong>{rupees(quote.total)}</strong> total<small>{shortDate(checkIn)} to {shortDate(checkOut)}</small></>
        : <><strong>{rupees(price)}</strong> a night</>}</p>
      <a className="button" href={quote ? "#reserve" : "#availability"}>{quote ? "Review and reserve" : "Choose dates"}</a>
    </div>
  );
}
