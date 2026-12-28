import Link from "next/link";
import { cn } from "@/lib/utils";

export interface Tab { label: string; href: string; here: boolean; count?: number }

export default function FilterTabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav aria-label={label} className="-mx-1 max-w-full overflow-x-auto px-1 py-1 [scrollbar-width:none]">
      <ul className="flex gap-1.5">
        {tabs.map((tab) => (
          <li key={tab.label}>
            <Link href={tab.href} scroll={false} prefetch={false} aria-current={tab.here ? "true" : undefined}
              className={cn("flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors sm:h-9", tab.here ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>
              {tab.label}{tab.count !== undefined && <span className={cn("text-xs tabular-nums", tab.here ? "opacity-85" : "text-muted-foreground")}>{tab.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
