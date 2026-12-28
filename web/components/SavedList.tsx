"use client";

import Link from "next/link";
import type { ListingCard } from "../../api/src/types.ts";
import { useSaved } from "@/lib/saved";
import StayCard from "./StayCard";

export default function SavedList({ stays }: { stays: ListingCard[] }) {
  const { ready, slugs } = useSaved();
  if (!ready) return <p className="quiet">Opening your list…</p>;
  const saved = stays.filter((s) => slugs.includes(s.slug));
  if (!saved.length) return <div className="empty"><p>Nothing saved yet. Press the heart on any stay to keep it here.</p><Link className="button" href="/#stays">Browse stays</Link></div>;
  return <div className="cards">{saved.map((s) => <StayCard key={s.slug} stay={s} />)}</div>;
}
