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
  /** Already taken off the total. */
  discount: { amount: number; label: string } | null;
  total: number;
}

export type Price = Omit<Quote, "checkIn" | "checkOut" | "discount">;

/** What a card shows: the searched nights, or the next free weekend. Without a free weekend, both dates are null. */
export interface Offer extends Price { checkIn: string | null; checkOut: string | null }

export interface Booking extends Quote {
  reference: string;
  listing: string;
  guests: number;
  name: string;
}

export interface User { id: string; name: string; email: string }
/** A guest's confirmed phone number, and whether they can confirm one now. */
export interface PhoneState { phone: string | null; available: boolean }

export interface MyBooking extends DateRange {
  reference: string;
  listing: Pick<Listing, "slug" | "name" | "place" | "state" | "land" | "kind"> & { cover: Photo };
  guests: number;
  nights: number;
  total: number;
  /** What the guest saved. */
  discount: number;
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

export const BOOKING_STATES = ["upcoming", "staying", "past", "cancelled", "held"] as const;
export type BookingState = (typeof BOOKING_STATES)[number];

/** One booking as the owner sees it. */
export interface AdminBooking extends DateRange {
  reference: string;
  kind: EntryKind;
  state: BookingState;
  /** A hold the owner ended, which counts as cancelled. */
  released: boolean;
  until: string | null;
  /** Null for the whole home. */
  rooms: Room[] | null;
  /** Who booked, or who a hold is for. */
  guest: string | null;
  guests: number;
  total: number;
  slug: string;
  stay: string;
  place: string;
  /** How to get there, not when: "20 min by car" from a station or airport. */
  arrival: Listing["arrival"];
  cover: Photo | null;
}

export interface AdminBookingPage {
  bookings: AdminBooking[];
  total: number;
  page: number;
  pages: number;
  /** How many match the search and dates in each state, whichever state is picked. */
  counts: Record<BookingState, number>;
}

export interface AdminBookingDetail extends AdminBooking {
  email: string | null;
  phone: string | null;
  note: string | null;
  /** This guest's other bookings, cancelled ones included. */
  otherBookings: number;
  /** Date and time in India, as 2026-12-28T14:05. */
  bookedAt: string;
  cancelledAt: string | null;
  nightly: number;
  subtotal: number;
  cleaning: number;
  service: number;
  discount: number;
  discountLabel: string | null;
  /** Their page under Guests. Null when nobody is named. */
  guestKey: string | null;
  isDemo: boolean;
  /** Whether the stay's page can be opened on the guest site. */
  live: boolean;
}

/** A loyalty level. It starts once a guest has completed this many stays. */
export interface LoyaltyTier { name: string; stays: number; percent: number }
export interface Loyalty { on: boolean; tiers: LoyaltyTier[] }
/** version is sent back with a change, so one made in another tab isn't lost. */
export interface SavedLoyalty extends Loyalty { version: string }

export const DISCOUNT_KINDS = ["percent", "amount"] as const;
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];
/** A one-off discount the owner gave, good for one booking. */
export interface GivenDiscount {
  id: string;
  kind: DiscountKind;
  value: number;
  label: string;
  expiresOn: string | null;
  /** The booking it was used for. */
  usedBy: string | null;
  state: "open" | "used" | "ended" | "removed";
}

/** repeat: two or more bookings. coming: staying now or still to arrive. none: signed up but nothing booked. */
export const GUEST_GROUPS = ["all", "repeat", "coming", "none"] as const;
export type GuestGroup = (typeof GUEST_GROUPS)[number];
export const GUEST_SORTS = ["value", "stays", "recent", "name"] as const;
export type GuestSort = (typeof GUEST_SORTS)[number];

/** One person, whether they have an account or the owner booked for them. Cancelled bookings only count as cancelled. */
export interface AdminGuest {
  key: string;
  /** False when they're known only from bookings the owner made. */
  account: boolean;
  name: string;
  email: string | null;
  phone: string | null;
  /** Completed. */
  stays: number;
  /** Staying now or still to come. */
  coming: number;
  cancelled: number;
  /** Nights of completed stays. */
  nights: number;
  /** What their bookings add up to, not money received. */
  value: number;
  /** The part of value from completed stays. */
  doneValue: number;
  /** What discounts have taken off. */
  saved: number;
  lastStay: string | null;
  nextStay: string | null;
  /** The day they signed up. */
  joined: string | null;
  tier: LoyaltyTier | null;
}
export interface GuestSummary { booked: number; repeat: number; value: number; repeatValue: number; saved: number; openDiscounts: number }
export interface AdminGuestPage {
  guests: AdminGuest[];
  /** The five whose bookings are worth most, whatever is searched for. */
  top: AdminGuest[];
  total: number;
  page: number;
  pages: number;
  counts: Record<GuestGroup, number>;
  summary: GuestSummary;
  loyalty: SavedLoyalty;
}
export interface GuestStay extends DateRange { reference: string; kind: EntryKind; state: BookingState; total: number; discount: number; stay: string; place: string }
export interface AdminGuestDetail extends AdminGuest {
  today: string;
  loyaltyOn: boolean;
  /** The level after theirs. */
  next: LoyaltyTier | null;
  /** Latest arrival first. */
  history: GuestStay[];
  discounts: GivenDiscount[];
}

export const BLOCK_REASONS = ["repairs", "own_use", "booked_elsewhere", "other"] as const;
export type BlockReason = (typeof BLOCK_REASONS)[number];
/** own: a booking the owner made from a hold. guest: made on the site, so view-only. */
export type EntryKind = "block" | "hold" | "own" | "guest";
export interface Room { id: string; name: string; sleeps: number }

/** Something that takes up nights: a booking, a hold, or dates the owner has blocked. */
export interface CalendarEntry extends DateRange {
  reference: string;
  kind: EntryKind;
  state: BookingState | "blocked";
  /** Who booked, or who a hold is for. */
  guest: string | null;
  /** Null for the whole home. */
  rooms: Room[] | null;
  /** When a hold ends, in India: 2026-12-28T14:05. */
  until: string | null;
  reason: BlockReason | null;
}

export interface EntryDetail extends CalendarEntry {
  slug: string;
  stay: string;
  /** Sent back with a change, so one made in another tab isn't lost. */
  version: string;
  phone: string | null;
  note: string | null;
  guests: number;
  total: number;
  /** Nights and cleaning at the home's normal price. Null for rooms, which have no price of their own. */
  usualTotal: number | null;
  /** False once it has ended or been released. */
  changeable: boolean;
}

export interface HomeRooms {
  slug: string;
  name: string;
  /** How many the whole home sleeps. */
  sleeps: number;
  version: string;
  /** Empty for a home that's only rented whole. */
  rooms: Room[];
}

/** What's in the way of a change. */
export type Clash = Pick<CalendarEntry, "reference" | "kind" | "guest" | "checkIn" | "checkOut" | "rooms" | "reason">;

export interface CalendarStay {
  slug: string;
  name: string;
  place: string;
  /** Hidden stays aren't for sale, but may still have guests booked. */
  hidden: boolean;
  /** Nights in this period when the whole home is free. */
  free: number;
  /** Empty for a home that's only rented whole. */
  rooms: Room[];
  /** For each night, how many of those rooms are free. */
  roomsFree: number[];
  entries: CalendarEntry[];
}

export interface Calendar {
  today: string;
  from: string;
  days: number;
  stays: CalendarStay[];
  /** For each night, how many homes on sale are completely free. */
  freeByNight: number[];
}

export type DayEntry = CalendarEntry & { slug: string; stay: string };
export interface Day {
  today: string;
  date: string;
  arriving: DayEntry[];
  leaving: DayEntry[];
  /** There the night before and the night after. */
  staying: DayEntry[];
  blocked: DayEntry[];
  held: DayEntry[];
  /** Holds that run out this day, for whatever nights. */
  holdsEnding: DayEntry[];
  freeHomes: { slug: string; name: string; place: string }[];
  /** Homes with some rooms free that night, but not all. */
  freeRooms: { slug: string; name: string; rooms: Room[] }[];
}

/** Counted per room at homes that have rooms. */
export interface LandNights { land: Land; nights: number; booked: number }
/** month is YYYY-MM. value is what its bookings add up to, not money received. */
export interface MonthValue { month: string; value: number; bookings: number }
export interface DashboardStats {
  arriving: number;
  leaving: number;
  /** People, not bookings. */
  staying: number;
  monthPercent: number;
  rating: number | null;
  reviews: number;
}

export interface Dashboard {
  today: string;
  days: number;
  lands: LandNights[];
  /** Whether any home on sale has rooms, which makes nights room nights. */
  hasRooms: boolean;
  stats: DashboardStats;
  staying: Pick<AdminBooking, "reference" | "guest" | "stay" | "guests">[];
  months: MonthValue[];
  latest: AdminBooking[];
  next: AdminBooking | null;
}
