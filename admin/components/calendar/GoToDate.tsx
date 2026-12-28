"use client";
import { Input } from "@/components/ui/input";
import { dateReady } from "@/lib/calendar";
import { useQueryField } from "@/lib/use-query";

export default function GoToDate({ from }: { from: string }) {
  const { text, busy, change } = useQueryField("from", from, dateReady);
  return <Input type="date" aria-label="Go to a date" aria-busy={busy} min="2000-01-01" max="2099-12-31" value={text} className="h-11 w-auto rounded-full px-3 text-sm sm:h-9" onChange={(e) => change(e.target.value)} />;
}
