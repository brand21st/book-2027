"use client";
import { useEffect, useState } from "react";
import { endOfHold } from "../../../api/src/dates.ts";
import type { BlockReason, Clash, EntryDetail } from "../../../api/src/types.ts";
import Clashes from "@/components/calendar/Clashes";
import type { Draft, Home } from "@/components/calendar/Desk";
import { Alert, box, Choices, Field } from "@/components/calendar/fields";
import { LOOKS } from "@/components/calendar/looks";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";
import { endText, indiaTime, moveFirst, REASONS } from "@/lib/calendar";
import { send, type Sent } from "@/lib/changes";
import { addDays, dates, daysBetween, plural, rupees } from "@/lib/format";
import { address } from "@/lib/query";
import { cn } from "@/lib/utils";

type Ends = "2" | "24" | "72" | "at" | "keep";
const HOUR = 3_600_000;
const wide = "h-11 rounded-full px-5";
const noun = { block: "block", hold: "hold", own: "booking", guest: "booking" };

interface Props { homes: Home[]; today: string; onDone: (message?: string) => void; onBusy: (busy: boolean) => void; draft?: Draft; entry?: EntryDetail }

/** A new block or hold, or one that's already on the calendar. */
export default function EntryForm({ entry, ...props }: Props) {
  const [latest, setLatest] = useState(entry);
  return <Fields key={latest?.version ?? "new"} {...props} entry={latest} onLatest={setLatest} />;
}

function Fields({ homes, today, draft, entry, onDone, onBusy, onLatest }: Props & { onLatest: (entry: EntryDetail) => void }) {
  const [form, setForm] = useState(() => ({
    kind: entry?.kind ?? ("block" as EntryDetail["kind"]),
    slug: entry?.slug ?? (draft?.slug || homes[0]?.slug || ""),
    rooms: entry ? entry.rooms?.map((r) => r.id) ?? null : draft?.room ? [draft.room] : null,
    checkIn: entry?.checkIn ?? draft!.checkIn,
    checkOut: entry?.checkOut ?? draft!.checkOut,
    nights: daysBetween(entry?.checkIn ?? draft!.checkIn, entry?.checkOut ?? draft!.checkOut),
    reason: entry?.reason ?? ("" as BlockReason | ""),
    name: entry?.guest ?? "",
    phone: entry?.phone ?? "",
    note: entry?.note ?? "",
    ends: (entry ? "keep" : "24") as Ends,
    at: entry?.until ?? "",
    guests: entry?.kind === "own" ? String(entry.guests) : "",
    total: entry?.kind === "own" ? String(entry.total) : "",
  }));
  const [first] = useState(form);
  const [clashes, setClashes] = useState<Clash[]>([]);
  const [failed, setFailed] = useState<Extract<Sent<EntryDetail>, { ok: false }> | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<"release" | "confirm" | null>(null);

  const set = (changes: Partial<typeof form>) => { setForm((now) => ({ ...now, ...changes })); setFailed(null); };
  const { kind, slug, rooms, checkIn, checkOut } = form;
  const changed = JSON.stringify(form) !== JSON.stringify(first);
  const locked = !!entry && (!entry.changeable || entry.kind === "guest");
  const home = homes.find((h) => h.slug === slug);
  const earliest = entry && entry.checkIn < today ? entry.checkIn : today;
  const latest = addDays(today, 730); // As far ahead as the API allows.
  const datesOk = !!checkOut && checkIn >= earliest && checkOut > checkIn && checkOut <= latest;
  const started = kind === "own" && !!entry && entry.checkIn <= today;

  // Ask what's in the way a moment after the dates or rooms change, and again when this tab is looked at again.
  const asked = datesOk && !locked ? address("clashes", { stay: slug, checkIn, checkOut, rooms: rooms?.join(","), except: entry?.reference }) : "";
  useEffect(() => {
    if (!asked) return setClashes([]);
    let old = false;
    const ask = () => send<{ clashes: Clash[] }>("GET", asked).then((answer) => { if (!old && answer.ok) setClashes(answer.data.clashes); });
    const again = () => { if (document.visibilityState === "visible") { setFailed((f) => (f?.clashes ? null : f)); ask(); } };
    const timer = setTimeout(ask, 300);
    document.addEventListener("visibilitychange", again);
    return () => { old = true; clearTimeout(timer); document.removeEventListener("visibilitychange", again); };
  }, [asked]);

  const until = () => (form.ends === "keep" ? undefined : form.ends === "at" ? form.at || undefined : indiaTime(new Date(Date.now() + Number(form.ends) * HOUR)));
  const endOf = () => {
    if (kind !== "hold" || !checkIn || (form.ends === "at" && !form.at)) return "";
    const end = endOfHold(checkIn, until() ?? entry?.until ?? undefined, new Date());
    return end.getTime() <= Date.now() ? "" : endText(indiaTime(end));
  };
  const ends = locked ? "" : endOf();

  async function run(what: Promise<Sent<EntryDetail>>, message: string) {
    setBusy(true);
    onBusy(true);
    setFailed(null);
    const answer = await what;
    setBusy(false);
    onBusy(false);
    if (answer.ok) return onDone(message);
    setAsking(null);
    if (answer.clashes) setClashes([]);
    setFailed(answer);
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    const nightsAndNote = { checkIn, checkOut, ...(rooms && { rooms }), note: form.note };
    const person = { name: form.name, phone: form.phone, ...(kind === "hold" && until() && { until: until() }) };
    const about = kind === "block" ? { reason: form.reason || undefined } : kind === "hold" ? person : { ...person, guests: Number(form.guests), total: Number(form.total) };
    if (entry) return run(send("PATCH", `entries/${entry.reference}`, { version: entry.version, ...nightsAndNote, ...about }), "Saved");
    return run(send("POST", kind === "block" ? "blocks" : "holds", { stay: slug, ...nightsAndNote, ...about }), `${kind === "block" ? "Blocked" : "Held"} ${dates({ checkIn, checkOut })}`);
  }

  const inTheWay = failed?.clashes ?? clashes;
  return (
    <form onSubmit={save} className="flex min-h-full flex-col">
      <header className="border-b px-5 pt-4 pb-3 pr-14">
        <SheetTitle className="text-2xl font-normal">{entry ? entry.stay : "Block or hold dates"}</SheetTitle>
        {entry && <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><span className={cn("h-3 w-5 rounded", LOOKS[entry.state].look || "bg-muted")} />{kind === "own" ? `Booked by you, ${LOOKS[entry.state].label.toLowerCase()}` : LOOKS[entry.state].label}{entry.until && !locked && `, until ${endText(entry.until)}`}</p>}
      </header>
      <div className="grid gap-5 px-5 py-4">
        {locked && <p className="rounded-xl bg-muted p-3 text-sm">{kind === "hold" ? "This hold has ended, so it can only be read." : entry.state === "cancelled" ? "This booking was cancelled, so it can only be read." : "These dates are over, so they can only be read."}</p>}
        {!entry && <Choices label="What to do" options={[["block", "Block"], ["hold", "Hold for someone"]]} chosen={(k) => kind === k} onChoose={(k) => set({ kind: k })} />}
        <fieldset disabled={locked || busy} hidden={asking === "confirm"} className="grid min-w-0 gap-5 [&[hidden]]:hidden">
          {!entry && <Field label="Home"><select value={slug} onChange={(e) => set({ slug: e.target.value, rooms: null })} className={box}>{homes.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}</select></Field>}
          {home && home.rooms.length > 0 && (
            <div className="grid gap-2">
              <Choices label="Which part" disabled={locked || busy} options={[["", "Whole home"], ...home.rooms.map((r): [string, string] => [r.id, r.name])]} chosen={(id) => (id ? !!rooms?.includes(id) : !rooms)}
                onChoose={(id) => { const next = rooms?.includes(id) ? rooms.filter((r) => r !== id) : [...(rooms ?? []), id]; set({ rooms: id && next.length ? next : null }); }} />
              {rooms && kind !== "own" && !locked && <p className="text-sm text-muted-foreground">Guests won't be able to book the whole home on these nights.</p>}
            </div>
          )}
          <div className="grid gap-1.5">
            <div className="grid grid-cols-2 gap-3">
              <Field label={kind === "block" ? "First night" : "Arrives"}><input type="date" required min={earliest} max={addDays(latest, -1)} value={checkIn} className={box}
                onChange={(e) => set(moveFirst(form, e.target.value, earliest))} /></Field>
              <Field label={kind === "block" ? "Free again" : "Leaves"}><input type="date" required min={addDays(checkIn >= earliest ? checkIn : earliest, 1)} max={latest} value={checkOut} className={box} onChange={(e) => { const next = e.target.value; set({ checkOut: next, ...(next > checkIn && next <= latest && checkIn >= earliest && { nights: daysBetween(checkIn, next) }) }); }} /></Field>
            </div>
            <p className="text-sm text-muted-foreground">{datesOk ? plural(form.nights, "night") : checkIn < earliest ? "Pick a first date from today on." : checkOut > latest ? "Pick dates within the next two years." : "The second date has to be after the first."}</p>
          </div>
          {!failed?.clashes && inTheWay.length > 0 && <Alert><p>Already taken on these nights:</p><Clashes slug={slug} clashes={inTheWay} /></Alert>}

          {kind === "block" ? (
            <Field label="Reason"><select required value={form.reason} onChange={(e) => set({ reason: e.target.value as BlockReason })} className={box}><option value="" disabled>Choose one</option>{Object.entries(REASONS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></Field>
          ) : (
            <>
              <Field label="Name"><input required maxLength={80} autoComplete="off" value={form.name} onChange={(e) => set({ name: e.target.value })} className={box} /></Field>
              <Field label="Phone (optional)"><input type="tel" maxLength={30} autoComplete="off" value={form.phone} onChange={(e) => set({ phone: e.target.value })} className={box} /></Field>
            </>
          )}
          {kind === "own" && <Money guests={form.guests} total={form.total} onChange={set} />}
          {kind === "hold" && !locked && (
            <div className="grid gap-2">
              <Choices<Ends> label="Hold for" disabled={busy} options={[...(entry ? [["keep", "No change"] as [Ends, string]] : []), ["2", "2 hours"], ["24", "24 hours"], ["72", "3 days"], ["at", "Until a time"]]} chosen={(v) => form.ends === v} onChoose={(v) => set({ ends: v })} />
              {form.ends === "at" && <Field label="Ends (India time)"><input type="datetime-local" required min={indiaTime(new Date())} value={form.at} onChange={(e) => set({ at: e.target.value })} className={box} /></Field>}
              <p className="text-sm text-muted-foreground" aria-live="polite">{ends ? `Frees up by itself: ${ends}. A hold never runs past its first night.` : "Pick a time that's still to come."}</p>
            </div>
          )}
          <Field label="Note (optional, guests never see it)"><textarea maxLength={500} rows={3} value={form.note} onChange={(e) => set({ note: e.target.value })} className={cn(box, "h-auto py-2")} /></Field>
        </fieldset>
        {failed && (
          <Alert>
            <p>{failed.error}</p>
            {failed.clashes && <Clashes slug={slug} clashes={failed.clashes} />}
            {failed.latest && <Button type="button" variant="outline" className="h-11 justify-self-start rounded-full px-4 sm:h-9" onClick={() => onLatest(failed.latest!)}>Show the newer version</Button>}
          </Alert>
        )}
        {asking === "confirm" && entry && <Confirm entry={entry} busy={busy} onCancel={() => setAsking(null)} onConfirm={(guests, total) => run(send("POST", `entries/${entry.reference}/confirm`, { version: entry.version, guests, total }), `Booked for ${entry.guest}`)} />}
      </div>

      {!locked && asking !== "confirm" && (
        <footer className="sticky bottom-0 mt-auto grid gap-2 border-t bg-popover px-5 py-3">
          {asking === "release" && entry ? (
            <>
              <p className="text-sm">{kind === "own" ? `Cancel this booking for ${entry.guest}? The dates open for guests again.` : `Release ${dates(entry)}? The dates open for guests straight away.`}</p>
              <div className="flex gap-2">
                <Button type="button" autoFocus variant="destructive" disabled={busy} className={wide} onClick={() => run(send("POST", `entries/${entry.reference}/release`, { version: entry.version }), kind === "own" ? "Booking cancelled" : "Released")}>{kind === "own" ? "Cancel booking" : "Release dates"}</Button>
                <Button type="button" variant="outline" className={wide} onClick={() => setAsking(null)}>Keep it</Button>
              </div>
            </>
          ) : (
            <>
              {kind === "hold" && entry && <Button type="button" variant="outline" disabled={busy || changed} className={wide} onClick={() => setAsking("confirm")}>{changed ? "Save your changes before booking it" : "Turn into a booking"}</Button>}
              <div className="flex gap-2">
                <Button type="submit" disabled={busy || !datesOk || (!!entry && !changed)} className={cn(wide, "flex-1")}>{busy ? "Saving…" : entry ? "Save" : kind === "block" ? "Block dates" : "Hold dates"}</Button>
                {entry && !started && <Button type="button" variant="outline" disabled={busy} className={wide} onClick={() => setAsking("release")}>{kind === "own" ? "Cancel booking" : `Release ${noun[kind]}`}</Button>}
              </div>
              {started && <p className="text-sm text-muted-foreground">This stay has started. To end it early, bring the leaving day forward.</p>}
            </>
          )}
        </footer>
      )}
    </form>
  );
}

function Money({ guests, total, onChange, autoFocus }: { autoFocus?: boolean; guests: string; total: string; onChange: (changes: { guests?: string; total?: string }) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label="Guests"><input type="number" autoFocus={autoFocus} required min={1} max={50} value={guests} onChange={(e) => onChange({ guests: e.target.value })} className={box} /></Field>
      <Field label="Agreed total (₹)"><input type="number" required min={0} max={100_000_000} step={1} value={total} onChange={(e) => onChange({ total: e.target.value })} className={box} /></Field>
    </div>
  );
}

/** Not a form of its own: it sits inside one. */
function Confirm({ entry, busy, onCancel, onConfirm }: { entry: EntryDetail; busy: boolean; onCancel: () => void; onConfirm: (guests: number, total: number) => void }) {
  const [money, setMoney] = useState({ guests: "", total: String(entry.usualTotal ?? "") });
  const ready = /^\d+$/.test(money.guests) && Number(money.guests) > 0 && /^\d+$/.test(money.total);
  return (
    <section className="grid gap-3 rounded-2xl border p-4" onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); if (ready && !busy) onConfirm(Number(money.guests), Number(money.total)); } }}>
      <h3 className="font-heading text-lg">Book {dates(entry)} for {entry.guest}</h3>
      <Money {...money} autoFocus onChange={(changes) => setMoney((now) => ({ ...now, ...changes }))} />
      <p className="text-sm text-muted-foreground">{entry.usualTotal !== null && `The usual price, cleaning included, is ${rupees(entry.usualTotal)}. `}You take the payment yourself, outside Otla.</p>
      <div className="flex gap-2">
        <Button type="button" disabled={busy || !ready} className={cn(wide, "flex-1")} onClick={() => onConfirm(Number(money.guests), Number(money.total))}>{busy ? "Booking…" : "Book it"}</Button>
        <Button type="button" variant="outline" className={wide} onClick={onCancel}>Back</Button>
      </div>
    </section>
  );
}
