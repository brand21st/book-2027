"use client";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { CalendarStay, Room } from "../../../api/src/types.ts";
import { useDesk } from "@/components/calendar/Desk";
import { isFree, lanes, pick } from "@/lib/calendar";
import { weekday } from "@/lib/format";

export interface Row { key: string; stay: CalendarStay; room: Room | null }
interface Cell { lane: string; night: string }
export const laneKey = (slug: string, room: Room | null) => (room ? `${slug}/${room.id}` : slug);

/**
 * Picking nights by dragging, by clicking the first and the last, or with the keyboard.
 * Cells carry data-lane and data-night. Only the active one can be tabbed to, and move says where the arrows go from it.
 */
export function usePicking(rows: Row[], nights: string[], today: string, move: (key: string, at: { row: number; night: number }) => { row: number; night: number } | null) {
  const { draft, start: open, setPicking } = useDesk();
  const box = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState<Cell | null>(null);
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [active, setActive] = useState<Cell | null>(null);
  const waiting = useRef<Cell | null>(null); // The first night, once clicked.
  const dragged = useRef<Cell | null>(null); // Where the mouse button went down.

  const rowOf = (lane: string) => rows.find((r) => r.key === lane);
  const free = ({ lane, night }: Cell) => {
    const row = rowOf(lane);
    return !!row && isFree(lanes(row.stay).find((l) => l.room?.id === row.room?.id)!.entries, night, today);
  };
  const at = (e: { target: EventTarget }): Cell | null => {
    const el = e.target as HTMLElement;
    const cell = el.closest("a") ? null : el.closest<HTMLElement>("[data-night]");
    return cell ? { lane: cell.dataset.lane!, night: cell.dataset.night! } : null;
  };
  const begin = (cell: Cell) => { setFrom(cell); setTo(cell.night); setNote(""); };
  const stop = (message = "") => { waiting.current = null; dragged.current = null; setFrom(null); setNote(message); };
  const finish = (first: Cell, last: string) => {
    const { stay, room } = rowOf(first.lane)!;
    const range = pick(stay, room, first.night, last, today);
    stop(range ? "" : "One of those nights is already taken.");
    if (range) open({ slug: stay.slug, room: room?.id ?? null, ...range });
  };
  const click = (cell: Cell) => {
    setActive(cell);
    if (waiting.current?.lane === cell.lane) return finish(waiting.current, cell.night);
    if (!free(cell)) return stop(cell.night < today ? "That night is in the past." : "That night is already taken.");
    waiting.current = cell;
    begin(cell);
  };

  const picking = from !== null;
  useEffect(() => { setPicking(picking); return () => setPicking(false); }, [picking, setPicking]);
  useEffect(() => {
    if (!picking) return;
    const up = (e: PointerEvent) => { if (dragged.current && !box.current?.contains(e.target as Node)) stop(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") stop(); };
    document.addEventListener("pointerup", up);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerup", up); document.removeEventListener("keydown", key); };
  }, [picking]);

  const handlers = {
    ref: box,
    onPointerDown(e: React.PointerEvent) {
      if (e.pointerType !== "mouse" || e.button !== 0) return; // On a touch screen, dragging scrolls.
      const cell = at(e);
      if (!cell || waiting.current?.lane === cell.lane || !free(cell)) return;
      dragged.current = cell;
      waiting.current = null;
      begin(cell);
    },
    onPointerMove(e: React.PointerEvent) {
      if (!from || e.pointerType !== "mouse") return;
      const cell = at(e);
      if (cell?.lane === from.lane && cell.night !== to) setTo(cell.night);
    },
    onPointerUp(e: React.PointerEvent) {
      const first = dragged.current;
      if (!first) return;
      dragged.current = null;
      const cell = at(e);
      if (cell && cell.lane === first.lane && cell.night === first.night) return; // A click. onClick takes it from here.
      if (cell?.lane === first.lane) finish(first, cell.night);
      else stop();
    },
    onClick(e: React.MouseEvent) {
      const cell = at(e);
      if (cell) click(cell);
    },
    onKeyDown(e: React.KeyboardEvent) {
      const cell = at(e);
      if (!cell) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); return click(cell); }
      const next = move(e.key, { row: rows.findIndex((r) => r.key === cell.lane), night: nights.indexOf(cell.night) });
      if (!next) return;
      e.preventDefault();
      const row = rows[next.row];
      const night = nights[next.night];
      if (!row || !night) return;
      // Drawn at once, so a held-down arrow key goes on from the new night.
      flushSync(() => { setActive({ lane: row.key, night }); if (from?.lane === row.key) setTo(night); });
      box.current?.querySelector<HTMLElement>("[data-night][tabindex='0']")?.focus();
    },
  };

  const here = active && rowOf(active.lane) && nights.includes(active.night) ? active : { lane: rows[0]?.key ?? "", night: nights.includes(today) ? today : nights[0]! };
  /** The nights picked in a lane so far, first and last. */
  const picked = (row: Row): [string, string] | null => {
    if (from?.lane === row.key) return from.night < to ? [from.night, to] : [to, from.night];
    return draft && laneKey(draft.slug, null) === row.stay.slug && draft.room === (row.room?.id ?? null) ? [draft.checkIn, draft.checkOut] : null;
  };
  /** A finished pick already has its leaving day. */
  const pickedDates = (row: Row, addDay: (iso: string) => string) => {
    const range = picked(row);
    return range && { checkIn: range[0], checkOut: from?.lane === row.key ? addDay(range[1]) : range[1] };
  };
  const hint = note || (from ? `First night ${weekday(from.night)}. Now pick the last night, or the same one again for one night.` : "");
  return { handlers, active: here, pickedDates, hint, free };
}
