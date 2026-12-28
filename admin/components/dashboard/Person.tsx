import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { shortName } from "@/lib/format";

const TINTS = ["var(--coast)", "var(--hills)", "var(--desert)", "var(--backwater)", "var(--forest)", "var(--city)"];

/** Initials and a shortened name. */
export default function Person({ name }: { name: string | null }) {
  if (!name) return <span className="text-muted-foreground">No guest</span>;
  const short = shortName(name);
  const initials = short.split(" ").map((part) => part[0]).join("");
  const tint = TINTS[[...name].reduce((n, c) => n + c.codePointAt(0)!, 0) % TINTS.length];
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={name}>
      <Avatar className="size-5" aria-hidden="true"><AvatarFallback className="text-[0.5625rem] font-bold text-[#17201f]" style={{ background: tint }}>{initials}</AvatarFallback></Avatar>
      <span className="max-w-32 truncate font-medium">{short}</span>
    </span>
  );
}
