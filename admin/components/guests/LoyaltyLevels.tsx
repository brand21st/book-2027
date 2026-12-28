"use client";
import { Award, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SavedLoyalty } from "../../../api/src/types.ts";
import { Alert, box } from "@/components/calendar/fields";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { send, type Sent } from "@/lib/changes";

interface Row { key: string; name: string; stays: string; percent: string }
const rowsOf = ({ tiers }: SavedLoyalty): Row[] => tiers.map((t, i) => ({ key: `saved-${i}`, name: t.name, stays: String(t.stays), percent: String(t.percent) }));
const columns = "grid grid-cols-[1fr_5rem_5rem_2.75rem] items-center gap-2";

function Form({ loyalty, onSaved, onBusy }: { loyalty: SavedLoyalty; onSaved: () => void; onBusy: (busy: boolean) => void }) {
  const [version, setVersion] = useState(loyalty.version);
  const [on, setOn] = useState(loyalty.on);
  const [rows, setRows] = useState(() => rowsOf(loyalty));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Extract<Sent<SavedLoyalty>, { ok: false }> | null>(null);
  const edit = (key: string, changes: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  const show = (latest: SavedLoyalty) => { setVersion(latest.version); setOn(latest.on); setRows(rowsOf(latest)); setFailed(null); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    onBusy(true);
    setFailed(null);
    const answer = await send<SavedLoyalty>("PUT", "loyalty", { version, on, tiers: rows.map((r) => ({ name: r.name, stays: Number(r.stays), percent: Number(r.percent) })) });
    setBusy(false);
    onBusy(false);
    if (answer.ok) onSaved();
    else setFailed(answer);
  }

  return (
    <form onSubmit={save} className="flex min-h-full flex-col">
      <header className="border-b px-5 pt-4 pb-3 pr-14">
        <SheetTitle className="text-2xl font-normal">Loyalty levels</SheetTitle>
        <p className="mt-1 text-sm text-muted-foreground">Guests with an account move up by themselves as they complete stays. Their percentage comes off the nights, not cleaning or the service fee.</p>
      </header>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 px-5 py-4">
        <label className="flex min-h-11 items-center justify-between gap-3 font-medium">Give loyalty discounts<Switch checked={on} disabled={busy} onCheckedChange={setOn} /></label>
        <div aria-hidden="true" className={`${columns} text-xs font-medium text-muted-foreground`}><span>Level</span><span>Stays</span><span>% off</span></div>
        <ul className="grid gap-2">
          {rows.map((r, i) => {
            const called = r.name || `level ${i + 1}`;
            return (
              <li key={r.key} className={columns}>
                <input required maxLength={30} value={r.name} placeholder="Regular" autoFocus={r.key.startsWith("new")} aria-label={`Name of level ${i + 1}`} onChange={(e) => edit(r.key, { name: e.target.value })} className={box} />
                <input type="number" inputMode="numeric" required min={1} max={1000} value={r.stays} aria-label={`Completed stays needed for ${called}`} onChange={(e) => edit(r.key, { stays: e.target.value })} className={box} />
                <input type="number" inputMode="numeric" required min={1} max={50} value={r.percent} aria-label={`Percentage off for ${called}`} onChange={(e) => edit(r.key, { percent: e.target.value })} className={box} />
                <Button type="button" variant="ghost" size="icon" className="size-11 rounded-full" disabled={rows.length === 1} aria-label={`Remove ${called}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}><Trash2 aria-hidden="true" /></Button>
              </li>
            );
          })}
        </ul>
        {rows.length < 5 && <Button type="button" variant="outline" className="h-11 justify-self-start rounded-full px-4 sm:h-9" onClick={() => setRows([...rows, { key: `new-${crypto.randomUUID()}`, name: "", stays: "", percent: "" }])}><Plus aria-hidden="true" />Add a level</Button>}
        <p className="text-sm text-muted-foreground">Changes apply to new bookings. Bookings already made keep their price.</p>
        {failed && <Alert><p>{failed.error}</p>{failed.latest && <Button type="button" variant="outline" className="h-11 justify-self-start rounded-full px-4 sm:h-9" onClick={() => show(failed.latest!)}>Show the newer version</Button>}</Alert>}
      </fieldset>
      <footer className="sticky bottom-0 mt-auto border-t bg-popover px-5 py-3"><Button type="submit" disabled={busy} className="h-11 w-full rounded-full">{busy ? "Saving…" : "Save levels"}</Button></footer>
    </form>
  );
}

/** The button that opens the levels, and the panel they're changed in. */
export default function LoyaltyLevels({ loyalty }: { loyalty: SavedLoyalty }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false); // The panel stays until it knows whether the change went through.
  useEffect(() => { if (saved) { const timer = setTimeout(() => setSaved(false), 5000); return () => clearTimeout(timer); } }, [saved]);
  return (
    <>
      <Sheet open={open} onOpenChange={(next) => { if (next || !saving.current) setOpen(next); }}>
        <SheetTrigger asChild><Button variant="outline" className="h-11 rounded-full px-4 sm:h-10"><Award aria-hidden="true" />Loyalty levels{!loyalty.on && " (off)"}</Button></SheetTrigger>
        <SheetContent aria-describedby={undefined} className="gap-0 overflow-y-auto [&_[data-slot=sheet-close]]:size-9 [&_[data-slot=sheet-close]]:rounded-full data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <Form loyalty={loyalty} onBusy={(busy) => { saving.current = busy; }} onSaved={() => { setOpen(false); setSaved(true); router.refresh(); }} />
        </SheetContent>
      </Sheet>
      <p role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center">{saved && <span className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg">Loyalty levels saved</span>}</p>
    </>
  );
}
