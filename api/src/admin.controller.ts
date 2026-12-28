import { Controller, Get, Inject, Param, Query, UseGuards } from "@nestjs/common";
import { AdminStore } from "./admin.store.js";
import { CalendarStore } from "./calendar.store.js";
import { AdminBookingsQueryDto, CalendarQueryDto, DashboardQueryDto, DayQueryDto } from "./dto.js";
import { HttpError } from "./errors.js";
import { LocalOnlyGuard } from "./local-only.guard.js";
import { TODAY } from "./tokens.js";
import { dtoPipe } from "./validation.js";

@Controller("admin")
@UseGuards(LocalOnlyGuard)
export class AdminController {
  constructor(@Inject(AdminStore) private readonly store: AdminStore, @Inject(CalendarStore) private readonly calendars: CalendarStore, @Inject(TODAY) private readonly today: () => string) {}

  @Get("dashboard")
  dashboard(@Query(dtoPipe(DashboardQueryDto)) { days = 1 }: DashboardQueryDto) {
    return this.store.dashboard(this.today(), days);
  }

  @Get("calendar")
  calendar(@Query(dtoPipe(CalendarQueryDto)) { from, days = 7, ...only }: CalendarQueryDto) {
    return this.calendars.calendar(this.today(), from ?? this.today(), days, only);
  }

  @Get("day")
  day(@Query(dtoPipe(DayQueryDto)) { date, land }: DayQueryDto) {
    return this.calendars.day(this.today(), date ?? this.today(), land);
  }

  @Get("bookings")
  bookings(@Query(dtoPipe(AdminBookingsQueryDto)) query: AdminBookingsQueryDto) {
    if (query.from && query.to && query.to < query.from) throw new HttpError(400, "The last date is before the first one.");
    return this.store.bookings(this.today(), query);
  }

  @Get("bookings/:reference")
  async booking(@Param("reference") reference: string) {
    const booking = await this.store.booking(this.today(), reference);
    if (!booking) throw new HttpError(404, "There's no booking with that reference.");
    return booking;
  }
}
