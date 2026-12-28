import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { address, type Query } from "@/lib/query";

export default function Pages({ page, pages, query, path = "/bookings" }: { page: number; pages: number; query: Query; path?: string }) {
  if (pages === 1) return null;
  const step = (to: number, label: React.ReactNode) => to < 1 || to > pages
    ? <Button variant="outline" className="h-11 sm:h-9" disabled>{label}</Button>
    : <Button asChild variant="outline" className="h-11 sm:h-9"><Link href={address(path, { ...query, page: to === 1 ? "" : String(to) })} prefetch={false}>{label}</Link></Button>;
  return (
    <nav aria-label="Pages" className="mt-3 flex items-center justify-between gap-3 text-sm">
      {step(page - 1, <><ChevronLeft aria-hidden="true" />Previous</>)}
      <span className="text-muted-foreground tabular-nums">Page {page} of {pages}</span>
      {step(page + 1, <>Next<ChevronRight aria-hidden="true" /></>)}
    </nav>
  );
}
