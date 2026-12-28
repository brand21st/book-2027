import { Inject, Injectable } from "@nestjs/common";
import { BookingsStore } from "./bookings.store.js";
import { nightsBetween } from "./dates.js";
import { isUnreachable } from "./db.js";
import { HttpError } from "./errors.js";
import { SiteStore } from "./site.store.js";
import { StaysStore } from "./stays.store.js";
import { TODAY } from "./tokens.js";
import { LANDS, type BookingSettings, type Land, type Listing, type ListingCard, type ListingDetail, type MyBooking, type PlacesResponse, type Quote, type User } from "./types.js";

const NO_STAY = "We couldn't find that stay.";

const score = (l: Listing) => ({
  rating: l.reviews.length ? Math.round((l.reviews.reduce((sum, r) => sum + r.stars, 0) / l.reviews.length) * 10) / 10 : null,
  reviewCount: l.reviews.length,
});

export const toCard = (l: Listing): ListingCard => ({
  slug: l.slug, name: l.name, place: l.place, state: l.state, land: l.land, kind: l.kind,
  price: l.price, guests: l.guests, bedrooms: l.bedrooms, baths: l.baths, arrival: l.arrival, amenities: l.amenities ?? [], ...score(l),
  cover: l.photos[0]!, photos: l.photos,
});

@Injectable()
export class ListingsService {
  constructor(
    @Inject(StaysStore) private readonly stays: StaysStore,
    @Inject(BookingsStore) private readonly bookings: BookingsStore,
    @Inject(SiteStore) private readonly site: SiteStore,
    @Inject(TODAY) private readonly today: () => string,
  ) {}

  async places(): Promise<PlacesResponse> {
    const listings = await this.stays.live();
    return {
      places: [...new Set(listings.map((l) => l.state))].sort(),
      lands: Object.fromEntries(LANDS.map((land) => [land, listings.filter((l) => l.land === land).length])) as Record<Land, number>,
    };
  }

  private checkDates(checkIn: string, checkOut: string, maxNights: number) {
    if (checkIn < this.today()) throw new HttpError(400, "Check-in can't be in the past.");
    const nights = nightsBetween(checkIn, checkOut);
    if (nights < 1) throw new HttpError(400, "Check-out has to be after check-in.");
    if (nights > maxNights) throw new HttpError(400, `Stays can be up to ${maxNights} nights.`);
    return nights;
  }

  async find(slug: string) {
    const listing = await this.stays.find(slug);
    if (!listing) throw new HttpError(404, NO_STAY);
    return listing;
  }

  async quote(slug: string, checkIn: string, checkOut: string) {
    const [stay, settings] = await Promise.all([this.find(slug), this.site.booking()]);
    return this.price(stay, checkIn, checkOut, settings);
  }

  private price(l: Listing, checkIn: string, checkOut: string, { servicePercent, maxNights }: BookingSettings): Quote {
    const nights = this.checkDates(checkIn, checkOut, maxNights);
    const subtotal = nights * l.price;
    const service = Math.round((subtotal * servicePercent) / 100);
    return { checkIn, checkOut, nights, nightly: l.price, subtotal, cleaning: l.cleaning, service, total: subtotal + l.cleaning + service };
  }

  async list(query: { land?: Land; place?: string; guests?: number; checkIn?: string; checkOut?: string; sort?: string }) {
    const { land, place, guests, checkIn, checkOut, sort = "featured" } = query;
    const now = this.today();
    let busy = new Set<string>();
    if (checkIn || checkOut) {
      if (!checkIn || !checkOut) throw new HttpError(400, "Choose both a check-in and a check-out date.");
      this.checkDates(checkIn, checkOut, (await this.site.booking()).maxNights);
      busy = await this.bookings.busyStays(checkIn, checkOut);
    }
    const cards = (await this.stays.live())
      .filter((l) => (!land || l.land === land) && (!place || l.state === place) && (!guests || l.guests >= guests) && !busy.has(l.slug))
      .map(toCard);
    if (sort === "price-low") cards.sort((a, b) => a.price - b.price);
    if (sort === "price-high") cards.sort((a, b) => b.price - a.price);
    if (sort === "rating") cards.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return { today: now, listings: cards };
  }

  async detail(slug: string): Promise<ListingDetail> {
    const now = this.today();
    const [listings, { maxNights }] = await Promise.all([this.stays.live(), this.site.booking()]);
    const listing = listings.find((l) => l.slug === slug);
    if (!listing) throw new HttpError(404, NO_STAY);
    const others = listings.filter((l) => l !== listing);
    const similar = [...others.filter((l) => l.land === listing.land), ...others.filter((l) => l.land !== listing.land)];
    const { id, ...shown } = listing;
    return { ...shown, ...score(listing), maxNights, today: now, booked: await this.bookings.booked(id, now), similar: similar.slice(0, 3).map(toCard) };
  }

  async book(user: User, input: { listing: string; checkIn: string; checkOut: string; guests: number }) {
    const [listing, settings] = await Promise.all([this.find(input.listing), this.site.booking()]);
    if (input.guests > listing.guests) throw new HttpError(400, `This stay sleeps up to ${listing.guests}.`);
    const booking = await this.bookings.book({ stayId: listing.id, slug: listing.slug, guests: input.guests, user, quote: this.price(listing, input.checkIn, input.checkOut, settings) })
      .catch((error) => {
        // It may have been saved just before the connection was lost.
        if (isUnreachable(error)) throw new HttpError(503, "We couldn't confirm that booking. Please check My bookings before you try again.");
        throw error;
      });
    if (!booking) throw new HttpError(409, "Some of those nights have just been taken. Please pick other dates.");
    return booking;
  }

  mine(user: User): Promise<MyBooking[]> {
    return this.bookings.of(user.id, this.today());
  }

  async cancel(user: User, reference: string) {
    const cancelled = await this.bookings.cancel(reference, user.id, this.today());
    const booking = (await this.mine(user)).find((b) => b.reference === reference);
    if (!booking) throw new HttpError(404, "We couldn't find that booking.");
    if (!cancelled) throw new HttpError(409, booking.status === "cancelled" ? "This booking is already cancelled." : "This stay has already started, so it can't be cancelled here.");
    return booking;
  }
}
