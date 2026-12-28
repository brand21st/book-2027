"use client";
import { Input } from "@/components/ui/input";
import { useQueryField } from "@/lib/use-query";

export default function GoToDate({ from }: { from: string }) {
  const { text, busy, change } = useQueryField("from", from);
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground" aria-busy={busy}>
      Starting<Input type="date" min="2000-01-01" max="2099-12-31" value={text} className="h-11 w-auto rounded-full px-3 text-sm sm:h-9" onChange={(e) => change(e.target.value)} />
    </label>
  );
}
