import { Module, type DynamicModule } from "@nestjs/common";
import { AccountsController } from "./accounts.controller.js";
import { AccountsService } from "./accounts.service.js";
import { AuthGuard } from "./auth.guard.js";
import { ListingsController } from "./listings.controller.js";
import { ListingsService } from "./listings.service.js";
import type { Store } from "./store.js";
import { COOKIE_SECURE, STORE, TODAY } from "./tokens.js";

export interface AppOptions {
  store: Store;
  today: () => string;
  secure: boolean;
}

@Module({})
export class AppModule {
  static forRoot(options: AppOptions): DynamicModule {
    return {
      module: AppModule,
      controllers: [ListingsController, AccountsController],
      providers: [
        { provide: STORE, useValue: options.store },
        { provide: TODAY, useValue: options.today },
        { provide: COOKIE_SECURE, useValue: options.secure },
        ListingsService,
        AccountsService,
        AuthGuard,
      ],
    };
  }
}
