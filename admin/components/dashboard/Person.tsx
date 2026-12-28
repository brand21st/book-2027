import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { shortName } from "@/lib/format";
import { cn } from "@/lib/utils";

const TINTS = ["var(--coast)", "var(--hills)", "var(--desert)", "var(--backwater)", "var(--forest)", "var(--city)"];

/** A coloured circle with a guest's initials. The same name always gets the same colour. */
export function Initials({ name, className }: { name: string; className?: string }) {
  const initials = shortName(name).split(" ").map((part) => part[0]).join("");
  const tint = TINTS[[...name].reduce((n, c) => n + c.codePointAt(0)!, 0) % TINTS.length];
  return <Avatar className={cn("size-5 text-[0.5625rem]", className)} aria-hidden="true"><AvatarFallback className="text-[length:inherit] font-bold text-[#17201f]" style={{ background: tint }}>{initials}</AvatarFallback></Avatar>;
}

/** Initials and a shortened name. */
export default function Person({ name }: { name: string | null }) {
  if (!name) return <span className="text-muted-foreground">No guest</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={name}>
      <Initials name={name} />
      <span className="max-w-32 truncate font-medium">{shortName(name)}</span>
    </span>
  );
}
