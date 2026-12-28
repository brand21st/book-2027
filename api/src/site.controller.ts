import { Controller, Get, Inject } from "@nestjs/common";
import { SiteStore } from "./site.store.js";

@Controller("site")
export class SiteController {
  constructor(@Inject(SiteStore) private readonly site: SiteStore) {}

  @Get()
  content() {
    return this.site.content();
  }
}
