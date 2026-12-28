import { Inject, Injectable } from "@nestjs/common";
import { BookingsStore } from "./bookings.store.js";
import { nextWeekends, nightsBetween } from "./dates.js";
import { isDiscountUsed, isUnreachable } from "./db.js";
import { bestDiscount } from "./discounts.js";
import { HttpError } from "./errors.js";
import { GuestsStore } from "./guests.store.js";
import { SiteStore } from "./site.store.js";
import { StaysStore } from "./stays.store.js";
import { TODAY } from "./tokens.js";
import { LANDS, type BookingSettings, type DateRange, type Land, type Listing, type ListingCard, type ListingDetail, type MyBooking, type PlacesResponse, type Price, type Quote, type User } from "./types.js";

const NO_STAY = "We couldn't find that stay.";
const WEEKENDS_AHEAD = 8;

const score = (l: Listing) => ({
  rating: l.reviews.length ? Math.round((l.reviews.reduce((sum, r) => sum + r.stars, 0) / l.reviews.length) * 10) / 10 : null,
  reviewCount: l.reviews.length,
});

const toCard = (l: Listing): Omit<ListingCard, "offer"> => ({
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
    @Inject(GuestsStore) private readonly guests: GuestsStore,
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

  async quote(slug: string, checkIn: string, checkOut: string, user?: User) {
    const [stay, settings] = await Promise.all([this.find(slug), this.site.booking()]);
    return (await this.price(stay, checkIn, checkOut, settings, user)).quote;
  }

  /** The price for these nights, with this guest's best discount taken off. */
  private async price(l: Listing, checkIn: string, checkOut: string, settings: BookingSettings, user?: User): Promise<{ quote: Quote; discountId: string | null }> {
    const nights = this.checkDates(checkIn, checkOut, settings.maxNights);
    const sum = this.sum(l, nights, settings);
    const standing = user && await this.guests.standing(user.id, this.today());
    const off = standing ? bestDiscount(sum.subtotal, standing.stays, standing.loyalty, standing.open) : null;
    return {
      quote: { checkIn, checkOut, ...sum, discount: off && { amount: off.amount, label: off.label }, total: sum.total - (off?.amount ?? 0) },
      discountId: off?.id ?? null,
    };
  }

  private sum(l: Listing, nights: number, { servicePercent }: BookingSettings): Price {
    const subtotal = nights * l.price;
    const service = Math.round((subtotal * servicePercent) / 100);
    return { nights, nightly: l.price, subtotal, cleaning: l.cleaning, service, total: subtotal + l.cleaning + service };
  }

  /** Adds an offer to each stay: the searched dates, or its own next free weekend. */
  private async cards(listings: Listing[], settings: BookingSettings, searched?: DateRange): Promise<ListingCard[]> {
    if (searched) {
      const nights = nightsBetween(searched.checkIn, searched.checkOut);
      return listings.map((l) => ({ ...toCard(l), offer: { ...searched, ...this.sum(l, nights, settings) } }));
    }
    const weekends = nextWeekends(this.today(), WEEKENDS_AHEAD);
    const taken = Map.groupBy(await this.bookings.taken(weekends[0]!.checkIn, weekends.at(-1)!.checkOut), (t) => t.slug);
    return listings.map((l) => {
      const free = weekends.find((w) => !taken.get(l.slug)?.some((t) => t.checkIn < w.checkOut && t.checkOut > w.checkIn));
      return { ...toCard(l), offer: { ...(free ?? { checkIn: null, checkOut: null }), ...this.sum(l, 2, settings) } };
    });
  }

  async list(query: { land?: Land; place?: string; guests?: number; checkIn?: string; checkOut?: string; sort?: string }) {
    const { land, place, guests, checkIn, checkOut, sort = "featured" } = query;
    const now = this.today();
    const settings = await this.site.booking();
    let busy = new Set<string>();
    let searched: DateRange | undefined;
    if (checkIn || checkOut) {
      if (!checkIn || !checkOut) throw new HttpError(400, "Choose both a check-in and a check-out date.");
      this.checkDates(checkIn, checkOut, settings.maxNights);
      searched = { checkIn, checkOut };
      busy = await this.bookings.busyStays(checkIn, checkOut);
    }
    const found = (await this.stays.live())
      .filter((l) => (!land || l.land === land) && (!place || l.state === place) && (!guests || l.guests >= guests) && !busy.has(l.slug));
    const cards = await this.cards(found, settings, searched);
    if (sort === "price-low") cards.sort((a, b) => a.offer.total - b.offer.total);
    if (sort === "price-high") cards.sort((a, b) => b.offer.total - a.offer.total);
    if (sort === "rating") cards.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return { today: now, listings: cards };
  }

  /** Similar stays follow the guest's own dates and party. Dates that can't be booked are ignored, so an old link still opens. */
  async detail(slug: string, { checkIn, checkOut, guests }: { checkIn?: string; checkOut?: string; guests?: number } = {}): Promise<ListingDetail> {
    const now = this.today();
    const [listings, settings] = await Promise.all([this.stays.live(), this.site.booking()]);
    const listing = listings.find((l) => l.slug === slug);
    if (!listing) throw new HttpError(404, NO_STAY);
    const nights = checkIn && checkOut && checkIn >= now ? nightsBetween(checkIn, checkOut) : 0;
    const searched = checkIn && checkOut && nights >= 1 && nights <= settings.maxNights ? { checkIn, checkOut } : undefined;
    const busy = searched && await this.bookings.busyStays(searched.checkIn, searched.checkOut);
    const others = listings.filter((l) => l !== listing && (!guests || l.guests >= guests) && !busy?.has(l.slug));
    const similar = [...others.filter((l) => l.land === listing.land), ...others.filter((l) => l.land !== listing.land)];
    const { id, ...shown } = listing;
    const [booked, cards] = await Promise.all([this.bookings.booked(id, now), this.cards(similar.slice(0, 3), settings, searched)]);
    return { ...shown, ...score(listing), maxNights: settings.maxNights, today: now, booked, similar: cards };
  }

  async book(user: User, input: { listing: string; checkIn: string; checkOut: string; guests: number; total?: number }) {
    const [listing, settings] = await Promise.all([this.find(input.listing), this.site.booking()]);
    if (input.guests > listing.guests) throw new HttpError(400, `This stay sleeps up to ${listing.guests}.`);
    const { quote, discountId } = await this.price(listing, input.checkIn, input.checkOut, settings, user);
    if (input.total !== undefined && input.total !== quote.total) throw new HttpError(409, "The price has changed. Please check the new total, then reserve again.");
    const booking = await this.bookings.book({ stayId: listing.id, slug: listing.slug, guests: input.guests, user, quote, discountId })
      .catch((error) => {
        if (isDiscountUsed(error)) throw new HttpError(409, "Your discount has just been used on another booking. Please check the new total, then reserve again.");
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
