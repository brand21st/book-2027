"use client";
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CalendarStay, EntryDetail } from "../../../api/src/types.ts";
import EntryForm from "@/components/calendar/EntryForm";
import RoomsForm from "@/components/calendar/RoomsForm";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { Result } from "@/lib/api";
import { addDays } from "@/lib/format";
import { useFresh } from "@/lib/use-fresh";
import { useQuery } from "@/lib/use-query";

export type Home = Pick<CalendarStay, "slug" | "name" | "place" | "rooms">;
/** Nights picked on the calendar, waiting to be blocked or held. room is an id, or null for the whole home. */
export interface Draft { slug: string; room: string | null; checkIn: string; checkOut: string }

const Context = createContext<{ draft: Draft | null; start: (draft: Draft) => void; openRooms: (slug: string) => void; setPicking: (picking: boolean) => void } | null>(null);
export const useDesk = () => {
  const desk = use(Context);
  if (!desk) throw new Error("Calendar parts must be inside Desk");
  return desk;
};

type Panel = { draft: Draft } | { rooms: string } | null;

/** Holds the side panel for blocks, holds and rooms, and keeps the calendar fresh while nothing is being changed. */
export default function Desk({ homes, today, entry, entryRef, children }: { homes: Home[]; today: string; entry: Result<EntryDetail> | null; entryRef: string; children: React.ReactNode }) {
  const router = useRouter();
  const setQuery = useQuery();
  const [panel, setPanel] = useState<Panel>(null);
  const [closing, setClosing] = useState("");
  const [picking, setPicking] = useState(false);
  const [news, setNews] = useState("");
  useFresh(picking || panel !== null || entry !== null);
  useEffect(() => { if (news) { const timer = setTimeout(() => setNews(""), 5000); return () => clearTimeout(timer); } }, [news]);

  const saving = useRef(false); // The panel stays until it knows whether a change went through.
  const setSaving = useCallback((busy: boolean) => { saving.current = busy; }, []);
  const opener = useRef<Element | null>(null);
  const closed = useRef(""); // The entry whose panel is closing.
  const start = useCallback((draft: Draft) => { opener.current = document.activeElement; setPanel({ draft }); }, []);
  const openRooms = useCallback((rooms: string) => { opener.current = document.activeElement; setPanel({ rooms }); }, []);
  const draft = panel && "draft" in panel ? panel.draft : null;
  const desk = useMemo(() => ({ draft, start, openRooms, setPicking }), [draft, start, openRooms]);

  const open = panel !== null || (entry !== null && closing !== entryRef);
  const close = (message = "") => {
    if (message) setNews(message);
    closed.current = panel ? "" : entryRef;
    if (panel) {
      setPanel(null);
      if (message) router.refresh();
    } else {
      setClosing(entryRef);
      setQuery({ entry: "" });
    }
  };
  /** Where the keyboard goes when the panel closes: what opened it, or the calendar when that's gone. */
  const backTo = () => {
    const from = closed.current ? document.querySelector(`[data-booking="${CSS.escape(closed.current)}"]`) : opener.current;
    return (from?.isConnected && from !== document.body ? from : document.querySelector("[data-night][tabindex='0']") ?? document.querySelector("[data-new]")) as HTMLElement | null;
  };
  // Opening the same entry again has to work after it was closed.
  useEffect(() => { if (!entryRef) setClosing(""); }, [entryRef]);

  return (
    <Context value={desk}>
      {children}
      <Sheet open={open} onOpenChange={(next) => { if (!next && !saving.current) close(); }}>
        <SheetContent aria-describedby={undefined} className="gap-0 overflow-y-auto [&_[data-slot=sheet-close]]:size-9 [&_[data-slot=sheet-close]]:rounded-full data-[side=right]:w-full data-[side=right]:sm:max-w-md"
          onCloseAutoFocus={(e) => { e.preventDefault(); backTo()?.focus({ preventScroll: true }); }}>
          {panel && "rooms" in panel ? <RoomsForm key={panel.rooms} slug={panel.rooms} onDone={close} onBusy={setSaving} />
            : draft ? <EntryForm homes={homes} today={today} draft={draft} onDone={close} onBusy={setSaving} />
            : entry?.ok ? <EntryForm key={entry.data.version} homes={homes} today={today} entry={entry.data} onDone={close} onBusy={setSaving} />
            : entry && <div className="p-5"><SheetTitle className="mb-2 text-2xl font-normal">Can't show this</SheetTitle><p>{entry.error}</p></div>}
        </SheetContent>
      </Sheet>
      <p role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center">{news && <span className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg">{news}</span>}</p>
    </Context>
  );
}

/** For anyone who'd rather fill in a form than pick nights. */
export function NewEntry({ slug, date }: { slug: string; date: string }) {
  const { start } = useDesk();
  return <Button data-new className="h-11 rounded-full px-4 sm:h-9" onClick={() => start({ slug, room: null, checkIn: date, checkOut: addDays(date, 1) })}>Block or hold</Button>;
}
