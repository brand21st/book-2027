"use client";
import { CalendarDays } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@/lib/use-query";

const RANGES = { 1: "Tonight", 7: "Next 7 nights", 30: "Next 30 nights" };

export default function RangePicker({ days }: { days: number }) {
  const setQuery = useQuery();
  const [busy, start] = useTransition();
  const [value, setValue] = useOptimistic(String(days));
  return (
    <Select value={value} onValueChange={(next) => start(() => { setValue(next); setQuery({ days: next === "1" ? "" : next }); })}>
      <SelectTrigger aria-label="Dates to show" aria-busy={busy} className="rounded-full pl-3 data-[size=default]:h-9"><CalendarDays aria-hidden="true" /><SelectValue>{RANGES[Number(value) as keyof typeof RANGES]}</SelectValue></SelectTrigger>
      <SelectContent position="popper" align="end">
        {Object.entries(RANGES).map(([n, label]) => <SelectItem key={n} value={n}>{label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
