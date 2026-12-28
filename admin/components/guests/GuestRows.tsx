import Link from "next/link";
import type { AdminGuest } from "../../../api/src/types.ts";
import Tier from "@/components/guests/Tier";
import { Initials } from "@/components/dashboard/Person";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dayMonthYear, plural, rupees } from "@/lib/format";

/** The next arrival, or else the last one. */
const when = (g: AdminGuest) => g.nextStay ? `Arrives ${dayMonthYear(g.nextStay)}` : g.lastStay ? `Last came ${dayMonthYear(g.lastStay)}` : g.cancelled ? "Cancelled" : "Nothing booked";

/** The whole row opens the guest. */
export default function GuestRows({ guests, hrefFor }: { guests: AdminGuest[]; hrefFor: (key: string) => string }) {
  return (
    <Table>
      <TableHeader className="[&_th]:h-8 [&_th]:bg-muted [&_th]:text-xs [&_th:first-child]:rounded-l-lg [&_th:last-child]:rounded-r-lg [&_tr]:border-0">
        <TableRow>
          <TableHead>Guest</TableHead><TableHead className="hidden lg:table-cell">Level</TableHead><TableHead className="hidden md:table-cell">Visits</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Stays</TableHead><TableHead className="text-right">Booking value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&_tr]:border-0">
        {guests.map((g) => (
          <TableRow key={g.key} className="relative has-focus-visible:bg-muted/50">
            <TableCell className="max-w-44 sm:max-w-60">
              <span className="flex items-center gap-2.5">
                <Initials name={g.name} className="size-8 text-[0.6875rem]" />
                <span className="min-w-0">
                  <Link href={hrefFor(g.key)} scroll={false} prefetch={false} data-booking={g.key}
                    className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                    {g.name}<span className="sr-only">, open guest</span>
                  </Link>
                  <span className="block truncate text-xs text-muted-foreground"><span className="md:hidden">{when(g)}</span><span className="hidden md:inline">{g.email ?? g.phone ?? "No contact details"}</span></span>
                </span>
              </span>
            </TableCell>
            <TableCell className="hidden lg:table-cell">{g.tier ? <Tier tier={g.tier} /> : <span className="text-muted-foreground">None yet</span>}</TableCell>
            <TableCell className="hidden text-muted-foreground md:table-cell">{when(g)}</TableCell>
            <TableCell className="hidden text-right tabular-nums sm:table-cell">{g.stays}{g.coming > 0 && <span className="block text-xs text-muted-foreground">{g.coming} coming</span>}</TableCell>
            <TableCell className="text-right tabular-nums">{rupees(g.value)}<span className="block text-xs text-muted-foreground sm:hidden">{plural(g.stays, "stay")}</span></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
