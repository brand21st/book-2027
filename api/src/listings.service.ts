import { Inject, Injectable } from "@nestjs/common";
import { listings } from "./data.js";
import { nightsBetween } from "./dates.js";
import { HttpError } from "./errors.js";
import type { Store } from "./store.js";
import { STORE, TODAY } from "./tokens.js";
import { LANDS, type Land, type Listing, type ListingCard, type ListingDetail, type MyBooking, type PlacesResponse, type Quote, type User } from "./types.js";

const MAX_NIGHTS = 30;
const SERVICE_RATE = 0.08;

const score = (l: Listing) => ({
  rating: Math.round((l.reviews.reduce((sum, r) => sum + r.stars, 0) / l.reviews.length) * 10) / 10,
  reviewCount: l.reviews.length,
});

export const toCard = (l: Listing): ListingCard => ({
  slug: l.slug, name: l.name, place: l.place, state: l.state, land: l.land, kind: l.kind,
  price: l.price, guests: l.guests, bedrooms: l.bedrooms, arrival: l.arrival, ...score(l),
  cover: l.photos[0]!, photos: l.photos,
});

@Injectable()
export class ListingsService {
  constructor(
    @Inject(STORE) private readonly store: Store,
    @Inject(TODAY) private readonly today: () => string,
  ) {}

  places(): PlacesResponse {
    return {
      places: [...new Set(listings.map((l) => l.state))].sort(),
      lands: Object.fromEntries(LANDS.map((land) => [land, listings.filter((l) => l.land === land).length])) as Record<Land, number>,
    };
  }

  checkDates(checkIn: string, checkOut: string) {
    if (checkIn < this.today()) throw new HttpError(400, "Check-in can't be in the past.");
    const nights = nightsBetween(checkIn, checkOut);
    if (nights < 1) throw new HttpError(400, "Check-out has to be after check-in.");
    if (nights > MAX_NIGHTS) throw new HttpError(400, `Stays can be up to ${MAX_NIGHTS} nights.`);
    return nights;
  }

  find(slug: string) {
    const listing = listings.find((l) => l.slug === slug);
    if (!listing) throw new HttpError(404, "We couldn't find that stay.");
    return listing;
  }

  quote(slug: string, checkIn: string, checkOut: string): Quote {
    const l = this.find(slug);
    const nights = this.checkDates(checkIn, checkOut);
    const subtotal = nights * l.price;
    const service = Math.round(subtotal * SERVICE_RATE);
    return { checkIn, checkOut, nights, nightly: l.price, subtotal, cleaning: l.cleaning, service, total: subtotal + l.cleaning + service };
  }

  list(query: { land?: Land; place?: string; guests?: number; checkIn?: string; checkOut?: string; sort?: string }) {
    const { land, place, guests, checkIn, checkOut, sort = "featured" } = query;
    const now = this.today();
    let busy = new Set<string>();
    if (checkIn || checkOut) {
      if (!checkIn || !checkOut) throw new HttpError(400, "Choose both a check-in and a check-out date.");
      this.checkDates(checkIn, checkOut);
      busy = this.store.busyListings(checkIn, checkOut);
    }
    const cards = listings
      .filter((l) => (!land || l.land === land) && (!place || l.state === place) && (!guests || l.guests >= guests) && !busy.has(l.slug))
      .map(toCard);
    if (sort === "price-low") cards.sort((a, b) => a.price - b.price);
    if (sort === "price-high") cards.sort((a, b) => b.price - a.price);
    if (sort === "rating") cards.sort((a, b) => b.rating - a.rating);
    return { today: now, listings: cards };
  }

  detail(slug: string): ListingDetail {
    const listing = this.find(slug);
    const now = this.today();
    const others = listings.filter((l) => l !== listing);
    const similar = [...others.filter((l) => l.land === listing.land), ...others.filter((l) => l.land !== listing.land)];
    return { ...listing, ...score(listing), today: now, booked: this.store.booked(listing.slug, now), similar: similar.slice(0, 3).map(toCard) };
  }

  book(user: User, input: { listing: string; checkIn: string; checkOut: string; guests: number }) {
    const listing = this.find(input.listing);
    if (input.guests > listing.guests) throw new HttpError(400, `This stay sleeps up to ${listing.guests}.`);
    const booking = this.store.book({ listing: listing.slug, guests: input.guests, user, quote: this.quote(listing.slug, input.checkIn, input.checkOut) });
    if (!booking) throw new HttpError(409, "Some of those nights have just been taken. Please pick other dates.");
    return booking;
  }

  mine(user: User): MyBooking[] {
    const now = this.today();
    return this.store.bookingsOf(user.id).map(({ cancelled, listing: slug, ...b }) => {
      const { name, place, state, land, kind, photos } = this.find(slug);
      const status = cancelled ? "cancelled" : b.checkIn > now ? "upcoming" : b.checkOut > now ? "current" : "past";
      return { ...b, listing: { slug, name, place, state, land, kind, cover: photos[0]! }, nights: nightsBetween(b.checkIn, b.checkOut), status };
    });
  }

  cancel(user: User, reference: string) {
    const cancelled = this.store.cancel(reference, user.id, this.today());
    const booking = this.mine(user).find((b) => b.reference === reference);
    if (!booking) throw new HttpError(404, "We couldn't find that booking.");
    if (!cancelled) throw new HttpError(409, booking.status === "cancelled" ? "This booking is already cancelled." : "This stay has already started, so it can't be cancelled here.");
    return booking;
  }
}
