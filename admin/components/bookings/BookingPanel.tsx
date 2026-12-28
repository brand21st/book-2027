import BookingDetail from "@/components/bookings/BookingDetail";
import DetailSheet from "@/components/bookings/DetailSheet";
import { SheetTitle } from "@/components/ui/sheet";
import type { getBooking } from "@/lib/api";

/** The side panel for ?booking=, on any page that lists bookings. */
export default function BookingPanel({ reference, detail }: { reference: string; detail: Awaited<ReturnType<typeof getBooking>> | null }) {
  if (!detail) return null;
  return (
    <DetailSheet key={reference} reference={reference}>
      {detail.ok ? <BookingDetail booking={detail.data} /> : <div className="p-5"><SheetTitle className="mb-2 text-2xl font-normal">Can't show this booking</SheetTitle><p>{detail.error}</p></div>}
    </DetailSheet>
  );
}
