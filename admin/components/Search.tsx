"use client";
import { LoaderCircle, Search as Glass } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useQueryField } from "@/lib/use-query";

export default function Search({ q, what = "bookings", by = "guest, stay, town or reference" }: { q: string; what?: string; by?: string }) {
  const { text, busy, change, sendNow } = useQueryField("q", q);
  const Icon = busy ? LoaderCircle : Glass;
  return (
    <form role="search" className="relative w-full max-sm:order-last sm:w-64" onSubmit={(e) => { e.preventDefault(); sendNow(); }}>
      <Icon className={`pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
      <Input type="search" aria-label={`Search ${what} by ${by}`} placeholder={`Search ${what}`} maxLength={80} value={text} className="h-11 rounded-full border-transparent bg-muted pl-10 sm:h-10" onChange={(e) => change(e.target.value)} />
    </form>
  );
}
