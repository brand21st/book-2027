import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from "@nestjs/common";
import { ChangesGuard } from "./changes.guard.js";
import { AdminGuestsQueryDto, GiveDiscountDto, SaveLoyaltyDto } from "./dto.js";
import { HttpError } from "./errors.js";
import { GuestsStore } from "./guests.store.js";
import { LocalOnlyGuard } from "./local-only.guard.js";
import { TODAY } from "./tokens.js";
import { dtoPipe } from "./validation.js";

const discountId = new ParseUUIDPipe({ exceptionFactory: () => new HttpError(404, "We couldn't find that discount.") });

/** The owner's view of guests, their discounts and the loyalty levels. */
@Controller("admin")
@UseGuards(LocalOnlyGuard, ChangesGuard)
export class GuestsController {
  constructor(@Inject(GuestsStore) private readonly store: GuestsStore, @Inject(TODAY) private readonly today: () => string) {}

  @Get("guests")
  guests(@Query(dtoPipe(AdminGuestsQueryDto)) query: AdminGuestsQueryDto) {
    return this.store.guests(this.today(), query);
  }

  @Get("guests/:key")
  guest(@Param("key") key: string) {
    return this.store.guest(this.today(), key);
  }

  @Post("guests/:key/discounts")
  give(@Param("key") key: string, @Body(dtoPipe(GiveDiscountDto)) input: GiveDiscountDto) {
    return this.store.give(this.today(), key, input);
  }

  @Post("discounts/:id/remove")
  @HttpCode(200)
  remove(@Param("id", discountId) id: string) {
    return this.store.remove(this.today(), id);
  }

  @Put("loyalty")
  saveLoyalty(@Body(dtoPipe(SaveLoyaltyDto)) input: SaveLoyaltyDto) {
    return this.store.saveLoyalty(input);
  }
}
