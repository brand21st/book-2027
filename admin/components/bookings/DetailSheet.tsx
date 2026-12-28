"use client";
import { useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useQuery } from "@/lib/use-query";

/** The panel at the side. It's in the address, so a booking or guest can be reloaded or bookmarked. part is what the address calls it. */
export default function DetailSheet({ reference, part = "booking", children }: { reference: string; part?: string; children: React.ReactNode }) {
  const setQuery = useQuery();
  const [open, setOpen] = useState(true);
  return (
    <Sheet open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery({ [part]: "" }); }}>
      <SheetContent aria-describedby={undefined} className="gap-0 overflow-y-auto [&_[data-slot=sheet-close]]:size-9 [&_[data-slot=sheet-close]]:rounded-full [&_[data-slot=sheet-close]]:bg-popover/90 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
        onCloseAutoFocus={(e) => { e.preventDefault(); document.querySelector<HTMLElement>(`[data-booking="${CSS.escape(reference)}"]`)?.focus({ preventScroll: true }); }}>
        {children}
      </SheetContent>
    </Sheet>
  );
}
