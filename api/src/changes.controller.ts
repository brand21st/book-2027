import { Body, Controller, Get, Inject, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ChangesGuard } from "./changes.guard.js";
import { BlockDto, ClashesQueryDto, ConfirmDto, EditEntryDto, HoldDto, VersionDto } from "./dto.js";
import { EntriesStore } from "./entries.store.js";
import { LocalOnlyGuard } from "./local-only.guard.js";
import { TODAY } from "./tokens.js";
import { dtoPipe } from "./validation.js";

/** What the owner can change: blocks, holds and their own bookings. */
@Controller("admin")
@UseGuards(LocalOnlyGuard, ChangesGuard)
export class ChangesController {
  constructor(@Inject(EntriesStore) private readonly entries: EntriesStore, @Inject(TODAY) private readonly today: () => string) {}

  @Post("blocks")
  block(@Body(dtoPipe(BlockDto)) input: BlockDto) {
    return this.entries.block(this.today(), input);
  }

  @Post("holds")
  hold(@Body(dtoPipe(HoldDto)) input: HoldDto) {
    return this.entries.hold(this.today(), input);
  }

  @Get("clashes")
  async clashes(@Query(dtoPipe(ClashesQueryDto)) query: ClashesQueryDto) {
    return { clashes: await this.entries.clashes(query) };
  }

  @Get("entries/:reference")
  entry(@Param("reference") reference: string) {
    return this.entries.entry(this.today(), reference);
  }

  @Patch("entries/:reference")
  edit(@Param("reference") reference: string, @Body(dtoPipe(EditEntryDto)) input: EditEntryDto) {
    return this.entries.edit(this.today(), reference, input);
  }

  @Post("entries/:reference/release")
  release(@Param("reference") reference: string, @Body(dtoPipe(VersionDto)) { version }: VersionDto) {
    return this.entries.release(this.today(), reference, version);
  }

  @Post("entries/:reference/confirm")
  confirm(@Param("reference") reference: string, @Body(dtoPipe(ConfirmDto)) input: ConfirmDto) {
    return this.entries.confirm(this.today(), reference, input);
  }
}
