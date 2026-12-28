"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { AdminGuestDetail, DiscountKind, GivenDiscount } from "../../../api/src/types.ts";
import { Alert, box, Choices, Field } from "@/components/calendar/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { send } from "@/lib/changes";
import { fullDate, rupees } from "@/lib/format";

const amountOf = ({ kind, value }: Pick<GivenDiscount, "kind" | "value">) => (kind === "percent" ? `${value}% off` : `${rupees(value)} off`);
const STATES: Record<GivenDiscount["state"], string> = { open: "Ready to use", used: "Used", ended: "Ended", removed: "Removed" };
const pill = "h-11 rounded-full px-4 sm:h-9";

/** One-off discounts for one guest: what they have, and a form to give another. */
export default function Discounts({ guest, today }: { guest: Pick<AdminGuestDetail, "key" | "name" | "discounts">; today: string }) {
  const router = useRouter();
  const [giving, setGiving] = useState(false);
  const [removing, setRemoving] = useState("");
  const [kind, setKind] = useState<DiscountKind>("percent");
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");
  const opener = useRef<HTMLButtonElement>(null);
  const first = guest.name.split(" ")[0];

  async function change(path: string, body: object, done: string) {
    setBusy(true);
    setError("");
    setNews("");
    const answer = await send<AdminGuestDetail>("POST", path, body);
    setBusy(false);
    if (!answer.ok) return setError(answer.error);
    setGiving(false);
    setRemoving("");
    setValue("");
    setLabel("");
    setExpiresOn("");
    setNews(done);
    router.refresh();
    // The button that was pressed is gone, so the keyboard goes back to the start of this part.
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  return (
    <div className="grid gap-3">
      {guest.discounts.length > 0 ? (
        <ul className="grid gap-2">
          {guest.discounts.map((d) => (
            <li key={d.id} className="rounded-xl border p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0"><span className="font-semibold">{amountOf(d)}</span><span className="block break-words text-muted-foreground">{d.label}</span></p>
                <Badge className={d.state === "open" ? "bg-[#e3f8e6] text-[#17692f] dark:bg-[#1f3a26] dark:text-[#9fe0ab]" : "bg-muted text-muted-foreground"}>{STATES[d.state]}</Badge>
              </div>
              <div className="mt-1 flex min-h-8 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>{d.usedBy ? `On booking ${d.usedBy}` : d.expiresOn ? `Book by ${fullDate(d.expiresOn)}` : "No end date"}</span>
                {d.state === "open" && (removing === d.id
                  ? <span className="flex gap-1.5"><Button type="button" size="sm" variant="ghost" className={pill} disabled={busy} onClick={() => setRemoving("")}>Keep</Button><Button type="button" size="sm" variant="destructive" autoFocus className={pill} disabled={busy} onClick={() => change(`discounts/${d.id}/remove`, {}, "Discount removed.")}>{busy ? "Removing…" : "Remove it"}</Button></span>
                  : <Button type="button" size="sm" variant="ghost" className={pill} disabled={busy} aria-label={`Remove ${amountOf(d)}, ${d.label}`} onClick={() => { setRemoving(d.id); setGiving(false); setError(""); }}>Remove</Button>)}
              </div>
            </li>
          ))}
        </ul>
      ) : !giving && <p className="text-muted-foreground">No one-off discounts yet.</p>}
      {giving ? (
        <form className="grid gap-3 rounded-xl border p-3" onSubmit={(e) => { e.preventDefault(); void change(`guests/${guest.key}/discounts`, { kind, value: Number(value), label, ...(expiresOn && { expiresOn }) }, `Discount given. ${first} sees it on their next price.`); }}>
          <Choices<DiscountKind> label="Take off" options={[["percent", "A percentage"], ["amount", "Rupees"]]} chosen={(k) => k === kind} onChoose={setKind} disabled={busy} />
          <Field label={kind === "percent" ? "Percentage off the nights" : "Rupees off the nights"}>
            <input type="number" inputMode="numeric" required autoFocus min={1} max={kind === "percent" ? 100 : 1_000_000} step={1} value={value} disabled={busy} onChange={(e) => setValue(e.target.value)} className={box} />
          </Field>
          <Field label={`What ${first} sees beside the price`}><input maxLength={60} value={label} placeholder="Your discount" disabled={busy} onChange={(e) => setLabel(e.target.value)} className={box} /></Field>
          <Field label="Last day to book with it (optional)"><input type="date" min={today} value={expiresOn} disabled={busy} onChange={(e) => setExpiresOn(e.target.value)} className={box} /></Field>
          <p className="text-xs text-muted-foreground">Good for one booking. If their loyalty level saves more, that's used instead and this is kept.</p>
          {error && <Alert><p>{error}</p></Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className={pill} disabled={busy} onClick={() => { setGiving(false); setError(""); }}>Cancel</Button>
            <Button type="submit" className={pill} disabled={busy}>{busy ? "Saving…" : "Give discount"}</Button>
          </div>
        </form>
      ) : (
        <>
          {error && <Alert><p>{error}</p></Alert>}
          <Button ref={opener} type="button" variant="outline" className={`${pill} justify-self-start`} disabled={busy} onClick={() => { setGiving(true); setRemoving(""); setError(""); setNews(""); }}>Give a discount</Button>
        </>
      )}
      <p role="status" className="text-sm font-medium empty:hidden">{news}</p>
    </div>
  );
}
