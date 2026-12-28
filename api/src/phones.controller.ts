import { Body, Controller, Get, HttpCode, Inject, Post, UseGuards } from "@nestjs/common";
import { AuthGuard } from "./auth.guard.js";
import { CurrentUser } from "./current-user.js";
import { ConfirmPhoneDto, PhoneDto } from "./dto.js";
import { PhonesService } from "./phones.service.js";
import type { User } from "./types.js";
import { dtoPipe } from "./validation.js";

@Controller("account/phone")
@UseGuards(AuthGuard)
export class PhonesController {
  constructor(@Inject(PhonesService) private readonly phones: PhonesService) {}

  @Get()
  state(@CurrentUser() user: User) {
    return this.phones.state(user);
  }

  /** Sends a code to the number. */
  @Post()
  @HttpCode(202)
  ask(@CurrentUser() user: User, @Body(dtoPipe(PhoneDto)) body: PhoneDto) {
    return this.phones.ask(user, body.phone);
  }

  @Post("confirm")
  @HttpCode(200)
  confirm(@CurrentUser() user: User, @Body(dtoPipe(ConfirmPhoneDto)) body: ConfirmPhoneDto) {
    return this.phones.confirm(user, body.code);
  }
}
