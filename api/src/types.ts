export const LANDS = ["coast", "hills", "desert", "backwater", "forest", "city"] as const;
export type Land = (typeof LANDS)[number];

export interface Review { name: string; month: string; stars: number; text: string }

export interface Photo {
  src: string;
  alt: string;
  caption: string;
}

export interface Listing {
  slug: string;
  name: string;
  place: string;
  state: string;
  land: Land;
  kind: string;
  /** Whole rupees per night. */
  price: number;
  cleaning: number;
  guests: number;
  bedrooms: number;
  beds: number;
  baths: number;
  arrival: { from: string; time: string };
  summary: string;
  about: string[];
  amenities: string[];
  rules: string[];
  host: { name: string; since: number; note: string };
  reviews: Review[];
  photos: Photo[];
}

export interface ListingCard extends Pick<Listing,
  "slug" | "name" | "place" | "state" | "land" | "kind" | "price" | "guests" | "bedrooms" | "baths" | "arrival" | "amenities"> {
  /** Null until someone has left a review. */
  rating: number | null;
  reviewCount: number;
  cover: Photo;
  photos: Photo[];
  offer: Offer;
}

/** A stay occupies the nights from checkIn up to, but not including, checkOut. */
export interface DateRange { checkIn: string; checkOut: string }

export interface ListingDetail extends Listing {
  rating: number | null;
  reviewCount: number;
  /** Roughly where the stay is. */
  map: { lat: number; lng: number } | null;
  maxNights: number;
  today: string;
  booked: DateRange[];
  similar: ListingCard[];
}

export interface Quote extends DateRange {
  nights: number;
  nightly: number;
  subtotal: number;
  cleaning: number;
  service: number;
  total: number;
}

export type Price = Omit<Quote, "checkIn" | "checkOut">;

/** What a card shows: the searched nights, or the next free weekend. Without a free weekend, both dates are null. */
export interface Offer extends Price { checkIn: string | null; checkOut: string | null }

export interface Booking extends Quote {
  reference: string;
  listing: string;
  guests: number;
  name: string;
}

export interface User { id: string; name: string; email: string }

export interface MyBooking extends DateRange {
  reference: string;
  listing: Pick<Listing, "slug" | "name" | "place" | "state" | "land" | "kind"> & { cover: Photo };
  guests: number;
  nights: number;
  total: number;
  status: "upcoming" | "current" | "past" | "cancelled";
}

export interface ListingsResponse {
  today: string;
  listings: ListingCard[];
}
export interface PlacesResponse {
  places: string[];
  lands: Record<Land, number>;
}

export interface RowFilter { land?: Land; state?: string; maxPrice?: number; minGuests?: number; loved?: boolean; limit?: number }
/** A row of stays on the landing page: chosen by a rule, or picked by hand. */
export type LandingRow = { id: string; title: string; note: string | null } &
  ({ kind: "filter"; filter: RowFilter } | { kind: "picked"; slugs: string[] });

/** Everything on the site the owner can reword or reorder. */
export interface SiteContent {
  title: string;
  description: string;
  tabs: { land: Land; label: string }[];
  rows: LandingRow[];
  footer: { bookingSteps: string[]; note: string };
  contact: { email: string; phone: string };
}
export interface BookingSettings { servicePercent: number; maxNights: number }
