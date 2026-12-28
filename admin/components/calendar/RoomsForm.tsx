"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { HomeRooms } from "../../../api/src/types.ts";
import Clashes from "@/components/calendar/Clashes";
import { Alert, box } from "@/components/calendar/fields";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";
import { send, type Sent } from "@/lib/changes";
import { cn } from "@/lib/utils";

interface Row { key: string; id?: string; name: string; sleeps: string }
const blank = (): Row => ({ key: crypto.randomUUID(), name: "", sleeps: "2" });
const rowsOf = (home: HomeRooms): Row[] => home.rooms.map((r) => ({ key: r.id, id: r.id, name: r.name, sleeps: String(r.sleeps) }));
const icon = "size-11 rounded-full sm:size-9";

/** The rooms in one home, saved all at once. */
export default function RoomsForm({ slug, onDone, onBusy }: { slug: string; onDone: (message?: string) => void; onBusy: (busy: boolean) => void }) {
  const [home, setHome] = useState<HomeRooms | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [failed, setFailed] = useState<Extract<Sent<HomeRooms>, { ok: false }> | null>(null);
  const [busy, setBusy] = useState(false);
  const show = (next: HomeRooms) => { setHome(next); setRows(rowsOf(next)); setFailed(null); };
  useEffect(() => {
    let old = false;
    send<HomeRooms>("GET", `stays/${slug}/rooms`).then((answer) => { if (!old) { if (answer.ok) show(answer.data); else setFailed(answer); } });
    return () => { old = true; };
  }, [slug]);

  const change = (next: Row[]) => { setRows(next); setFailed(null); };
  const edit = (key: string, changes: Partial<Row>) => change(rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  const move = (i: number, by: number) => { const next = [...rows]; next.splice(i + by, 0, ...next.splice(i, 1)); change(next); };
  const whole = home?.rooms.length === 0;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    onBusy(true);
    const answer = await send<HomeRooms>("PUT", `stays/${slug}/rooms`, { version: home!.version, rooms: rows.map(({ id, name, sleeps }) => ({ ...(id && { id }), name, sleeps: Number(sleeps) })) });
    setBusy(false);
    onBusy(false);
    if (answer.ok) onDone("Rooms saved");
    else setFailed(answer);
  }

  return (
    <form onSubmit={save} className="flex min-h-full flex-col">
      <header className="border-b px-5 pt-4 pb-3 pr-14">
        <SheetTitle className="text-2xl font-normal">{home ? `Rooms at ${home.name}` : "Rooms"}</SheetTitle>
        {home && <p className="mt-1 text-sm text-muted-foreground">The whole home sleeps {home.sleeps}.</p>}
      </header>
      <div className="grid gap-4 px-5 py-4">
        {!home && !failed && <p role="status" className="text-sm text-muted-foreground">Loading…</p>}
        {whole && <p className="text-sm">This home is only rented whole. Add two or more rooms, and you can block or hold each one, or the whole home. Anyone already booked keeps every room.</p>}
        {home && (
          <fieldset disabled={busy} className="grid min-w-0 gap-3">
            {rows.length > 0 && <div aria-hidden="true" className="grid grid-cols-[1fr_4.5rem] gap-2 text-sm font-medium"><span>Name</span><span>Sleeps</span></div>}
            <ol className="grid gap-3">
              {rows.map((r, i) => {
                const called = r.name || `room ${i + 1}`;
                return (
                  <li key={r.key} className="grid gap-1.5 border-b pb-3 last:border-0">
                    <div className="grid grid-cols-[1fr_4.5rem] gap-2">
                      <input required maxLength={80} value={r.name} aria-label={`Name of room ${i + 1}`} placeholder="Garden room" autoFocus={!r.id && !r.name && i === rows.length - 1} onChange={(e) => edit(r.key, { name: e.target.value })} className={box} />
                      <input type="number" required min={1} max={50} value={r.sleeps} aria-label={`How many ${called} sleeps`} onChange={(e) => edit(r.key, { sleeps: e.target.value })} className={box} />
                    </div>
                    <div className="flex gap-1">
                      <Button type="button" variant="ghost" size="icon" className={icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${called} up`}><ArrowUp aria-hidden="true" /></Button>
                      <Button type="button" variant="ghost" size="icon" className={icon} disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${called} down`}><ArrowDown aria-hidden="true" /></Button>
                      <Button type="button" variant="ghost" size="icon" className={cn(icon, "ml-auto")} disabled={!whole && rows.length === 1} onClick={() => change(rows.filter((x) => x.key !== r.key))} aria-label={`Remove ${called}`}><Trash2 aria-hidden="true" /></Button>
                    </div>
                  </li>
                );
              })}
            </ol>
            {!whole && rows.length === 1 && <p className="text-sm text-muted-foreground">With one room left, this home goes back to being rented whole.</p>}
            {rows.length < 20 && <Button type="button" variant="outline" className="h-11 justify-self-start rounded-full px-4 sm:h-9" onClick={() => change([...rows, blank(), ...(whole && !rows.length ? [blank()] : [])])}><Plus aria-hidden="true" />{rows.length ? "Add a room" : "Add rooms"}</Button>}
          </fieldset>
        )}
        {failed && (
          <Alert>
            <p>{failed.error}</p>
            {failed.clashes && <Clashes slug={slug} clashes={failed.clashes} />}
            {failed.latest && <Button type="button" variant="outline" className="h-11 justify-self-start rounded-full px-4 sm:h-9" onClick={() => show(failed.latest!)}>Show the newer version</Button>}
          </Alert>
        )}
      </div>
      {home && rows.length > 0 && <footer className="sticky bottom-0 mt-auto border-t bg-popover px-5 py-3"><Button type="submit" disabled={busy || JSON.stringify(rows) === JSON.stringify(rowsOf(home))} className="h-11 w-full rounded-full">{busy ? "Saving…" : "Save rooms"}</Button></footer>}
    </form>
  );
}
