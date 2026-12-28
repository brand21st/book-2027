import Image from "next/image";
import Link from "next/link";
import type { AdminBooking } from "../../../api/src/types.ts";
import State from "@/components/bookings/State";
import Person from "@/components/dashboard/Person";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { roomNames } from "@/lib/calendar";
import { dates, rupees } from "@/lib/format";

/** The whole row opens the booking. */
export default function BookingRows({ rows, hrefFor }: { rows: AdminBooking[]; hrefFor: (reference: string) => string }) {
  return (
    <Table>
      <TableHeader className="[&_th]:h-8 [&_th]:bg-muted [&_th]:text-xs [&_th:first-child]:rounded-l-lg [&_th:last-child]:rounded-r-lg [&_tr]:border-0">
        <TableRow>
          <TableHead>Stay</TableHead><TableHead className="hidden sm:table-cell">Guest</TableHead><TableHead className="hidden md:table-cell">Dates</TableHead>
          <TableHead className="hidden text-right lg:table-cell">Guests</TableHead><TableHead className="text-right max-sm:rounded-r-lg">Total</TableHead><TableHead className="hidden sm:table-cell">Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="[&_tr]:border-0">
        {rows.map((b) => (
          <TableRow key={b.reference} className="relative has-focus-visible:bg-muted/50">
            <TableCell className="max-w-44">
              <span className="flex items-center gap-2.5">
                {b.cover && <Image src={b.cover.src} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full object-cover" />}
                <span className="min-w-0">
                  <Link href={hrefFor(b.reference)} scroll={false} prefetch={false} data-booking={b.reference}
                    className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset">
                    {b.stay}<span className="sr-only">, {b.guest ?? "no guest"}, open booking</span>
                  </Link>
                  <span className="block truncate text-xs text-muted-foreground"><span className="md:hidden">{dates(b)}</span><span className="hidden md:inline">{b.rooms ? roomNames(b.rooms) : b.place}</span></span>
                </span>
              </span>
            </TableCell>
            <TableCell className="hidden sm:table-cell"><span className="inline-flex rounded-full border py-0.5 pr-2.5 pl-1"><Person name={b.guest} /></span></TableCell>
            <TableCell className="hidden text-muted-foreground md:table-cell">{dates(b)}</TableCell>
            <TableCell className="hidden text-right tabular-nums lg:table-cell">{b.kind !== "hold" && b.guests}</TableCell>
            <TableCell className="text-right tabular-nums">{b.kind !== "hold" && rupees(b.total)}<span className="mt-0.5 block sm:hidden"><State of={b.state} released={b.released} /></span></TableCell>
            <TableCell className="hidden sm:table-cell"><State of={b.state} released={b.released} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
