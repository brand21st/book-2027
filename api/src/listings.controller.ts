import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, UseGuards } from "@nestjs/common";
import { AuthGuard, MaybeUserGuard } from "./auth.guard.js";
import { CreateBookingDto, ListingsQueryDto, QuoteQueryDto, TripQueryDto } from "./dto.js";
import { CurrentUser } from "./current-user.js";
import { ListingsService } from "./listings.service.js";
import type { User } from "./types.js";
import { dtoPipe } from "./validation.js";

@Controller()
export class ListingsController {
  constructor(@Inject(ListingsService) private readonly listings: ListingsService) {}

  @Get("health")
  health() {
    return { ok: true };
  }

  @Get("places")
  places() {
    return this.listings.places();
  }

  @Get("listings")
  list(@Query(dtoPipe(ListingsQueryDto)) query: ListingsQueryDto) {
    return this.listings.list(query);
  }

  /** A logged-in guest's own price, with their discount taken off. */
  @Get("listings/:slug/quote")
  @UseGuards(MaybeUserGuard)
  quote(@CurrentUser() user: User | undefined, @Param("slug") slug: string, @Query(dtoPipe(QuoteQueryDto)) query: QuoteQueryDto) {
    return this.listings.quote(slug, query.checkIn, query.checkOut, user);
  }

  @Get("listings/:slug")
  detail(@Param("slug") slug: string, @Query(dtoPipe(TripQueryDto)) trip: TripQueryDto) {
    return this.listings.detail(slug, trip);
  }

  @Post("bookings")
  @HttpCode(201)
  @UseGuards(AuthGuard)
  book(@CurrentUser() user: User, @Body(dtoPipe(CreateBookingDto)) body: CreateBookingDto) {
    return this.listings.book(user, body);
  }

  @Get("bookings")
  @UseGuards(AuthGuard)
  async bookings(@CurrentUser() user: User) {
    return { bookings: await this.listings.mine(user) };
  }

  @Post("bookings/:reference/cancel")
  @UseGuards(AuthGuard)
  cancel(@CurrentUser() user: User, @Param("reference") reference: string) {
    return this.listings.cancel(user, reference);
  }
}
