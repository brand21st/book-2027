import { Body, Controller, Delete, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AccountsService } from "./accounts.service.js";
import { AuthGuard } from "./auth.guard.js";
import { CurrentUser } from "./current-user.js";
import { LogInDto, SignUpDto } from "./dto.js";
import { SESSION_COOKIE } from "./tokens.js";
import type { User } from "./types.js";
import { dtoPipe } from "./validation.js";

@Controller()
export class AccountsController {
  constructor(@Inject(AccountsService) private readonly accounts: AccountsService) {}

  @Post("account")
  @HttpCode(201)
  signUp(@Res({ passthrough: true }) reply: FastifyReply, @Body(dtoPipe(SignUpDto)) body: SignUpDto) {
    return this.accounts.signUp(reply, body);
  }

  @Get("account")
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: User) {
    return user;
  }

  @Post("session")
  @HttpCode(200)
  session(@Res({ passthrough: true }) reply: FastifyReply, @Body(dtoPipe(LogInDto)) body: LogInDto) {
    return this.accounts.session(reply, body.email, body.password);
  }

  @Delete("session")
  @HttpCode(204)
  async logOut(@Req() request: FastifyRequest, @Res({ passthrough: true }) reply: FastifyReply) {
    await this.accounts.logOut(reply, request.cookies?.[SESSION_COOKIE]);
  }
}
