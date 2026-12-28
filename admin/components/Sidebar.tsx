"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeSwitch from "@/components/ThemeSwitch";
import { groups } from "@/lib/sections";
import { cn } from "@/lib/utils";

const Mark = () => <svg viewBox="0 0 32 32" className="size-5" aria-hidden="true"><path fill="currentColor" d="M11 3h10v9H11zM6 14h20v6H6zM1 22h30v7H1z" /></svg>;

export default function Sidebar({ dark, onPick }: { dark: boolean; onPick?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col overflow-y-auto p-3">
      <Link href="/" onClick={onPick} className="mb-4 flex items-center gap-2.5 rounded-lg p-1 text-lg font-semibold tracking-tight">
        <span className="grid size-9 place-items-center rounded-xl bg-foreground text-background"><Mark /></span>Otla
      </Link>
      <nav aria-label="Panel" className="grid gap-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-2.5 text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">{group.label}</p>
            <ul className="grid gap-0.5">
              {group.items.map(({ slug, label, icon: Icon }) => {
                const here = path === `/${slug}`;
                return (
                  <li key={slug}>
                    <Link href={`/${slug}`} onClick={onPick} aria-current={here ? "page" : undefined}
                      className={cn("flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors lg:h-9", here ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>
                      <Icon className={cn("size-4", !here && "text-muted-foreground")} aria-hidden="true" />{label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <ThemeSwitch dark={dark} />
      <div className="mt-auto flex items-center gap-2.5 px-1 pt-5">
        <span className="grid size-9 place-items-center rounded-full bg-(--city) text-sm font-bold text-[#17201f]" aria-hidden="true">O</span>
        <p className="text-sm font-semibold">Owner<span className="block text-xs font-normal text-muted-foreground">On this computer only</span></p>
      </div>
    </div>
  );
}
