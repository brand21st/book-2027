"use client";
import type { Home } from "@/components/calendar/Desk";
import { useQuery } from "@/lib/use-query";

export default function HomePicker({ homes, home }: { homes: Pick<Home, "slug" | "name">[]; home: string }) {
  const setQuery = useQuery();
  return (
    <select aria-label="Home" value={home} onChange={(e) => setQuery({ home: e.target.value, land: "" })}
      className="h-11 max-w-48 rounded-full border border-input bg-card px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9">
      <option value="">All homes</option>
      {homes.map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}
    </select>
  );
}
