import { Module, type DynamicModule } from "@nestjs/common";
import { AccountsController } from "./accounts.controller.js";
import { AccountsService } from "./accounts.service.js";
import { AccountsStore } from "./accounts.store.js";
import { AdminController } from "./admin.controller.js";
import { AdminStore } from "./admin.store.js";
import { AuthGuard } from "./auth.guard.js";
import { BookingsStore } from "./bookings.store.js";
import { CalendarStore } from "./calendar.store.js";
import { ChangesController } from "./changes.controller.js";
import type { Db } from "./db.js";
import { EntriesStore } from "./entries.store.js";
import { GuestsController } from "./guests.controller.js";
import { GuestsStore } from "./guests.store.js";
import { HoldsTimer } from "./holds.timer.js";
import { ListingsController } from "./listings.controller.js";
import { ListingsService } from "./listings.service.js";
import { RoomsStore } from "./rooms.store.js";
import { SiteController } from "./site.controller.js";
import { SiteStore } from "./site.store.js";
import { StaysStore } from "./stays.store.js";
import { COOKIE_SECURE, DB, TODAY } from "./tokens.js";

export interface AppOptions {
  db: Db;
  today: () => string;
  secure: boolean;
  /** Adds the owner's routes. Off for the live site until admin logins exist. */
  admin: boolean;
}

@Module({})
export class AppModule {
  static forRoot(options: AppOptions): DynamicModule {
    return {
      module: AppModule,
      controllers: [ListingsController, AccountsController, SiteController, ...(options.admin ? [AdminController, ChangesController, GuestsController] : [])],
      providers: [
        { provide: DB, useValue: options.db },
        ...[StaysStore, BookingsStore, AccountsStore, SiteStore, AdminStore, CalendarStore, EntriesStore, RoomsStore, GuestsStore].map((store) => ({ provide: store, useFactory: (db: Db) => new store(db), inject: [DB] })),
        { provide: TODAY, useValue: options.today },
        { provide: COOKIE_SECURE, useValue: options.secure },
        ListingsService,
        AccountsService,
        AuthGuard,
        HoldsTimer,
      ],
    };
  }
}
