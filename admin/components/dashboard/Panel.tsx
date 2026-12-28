import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A titled box on the dashboard. */
export default function Panel({ title, note, aside, className, children }: { title: string; note?: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("block min-w-0 rounded-2xl border p-4 shadow-none ring-0", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-sans text-base font-semibold">{title}{note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}</h2>
        {aside}
      </div>
      {children}
    </Card>
  );
}
