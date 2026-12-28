import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { BookingsStore } from "./bookings.store.js";

/** Marks finished holds each minute. Only tidying: they stop closing nights by themselves. */
@Injectable()
export class HoldsTimer implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;

  constructor(@Inject(BookingsStore) private readonly bookings: BookingsStore) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      this.bookings.expireHolds().catch((error) => console.error("Couldn't tidy up finished holds:", (error as Error).message));
    }, 60_000).unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }
}
