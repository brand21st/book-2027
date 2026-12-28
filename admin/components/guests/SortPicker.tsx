"use client";
import type { GuestSort } from "../../../api/src/types.ts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@/lib/use-query";

const SORTS: Record<GuestSort, string> = { value: "Highest value", stays: "Most stays", recent: "Booked most recently", name: "Name, A to Z" };

export default function SortPicker({ sort }: { sort: GuestSort }) {
  const setQuery = useQuery();
  return (
    <Select value={sort} onValueChange={(next) => setQuery({ sort: next === "value" ? "" : next, page: "" })}>
      <SelectTrigger aria-label="Order guests by" className="rounded-full px-4 data-[size=default]:h-11 sm:data-[size=default]:h-9"><SelectValue /></SelectTrigger>
      <SelectContent position="popper" align="end">{Object.entries(SORTS).map(([value, label]) => <SelectItem key={value} value={value} className="py-2">{label}</SelectItem>)}</SelectContent>
    </Select>
  );
}
