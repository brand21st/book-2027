import { CanActivate, ExecutionContext, Inject, Injectable } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { AccountsStore } from "./accounts.store.js";
import { HttpError } from "./errors.js";
import { SESSION_COOKIE } from "./tokens.js";
import type { User } from "./types.js";

/** Notes who is asking when they're logged in, and lets everyone through. */
@Injectable()
export class MaybeUserGuard implements CanActivate {
  constructor(@Inject(AccountsStore) private readonly store: AccountsStore) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<FastifyRequest & { user?: User }>();
    const token = request.cookies?.[SESSION_COOKIE];
    request.user = (token && await this.store.sessionUser(token)) || undefined;
    return true;
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(AccountsStore) private readonly store: AccountsStore) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<FastifyRequest & { user?: User }>();
    const token = request.cookies?.[SESSION_COOKIE];
    const user = token ? await this.store.sessionUser(token) : null;
    if (!user) throw new HttpError(401, "Please log in first.");
    request.user = user;
    return true;
  }
}
