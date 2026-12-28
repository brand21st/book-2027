import { CanActivate, ExecutionContext, Inject, Injectable } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { HttpError } from "./errors.js";
import type { Store } from "./store.js";
import { SESSION_COOKIE, STORE } from "./tokens.js";
import type { User } from "./types.js";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(STORE) private readonly store: Store) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<FastifyRequest & { user?: User }>();
    const token = request.cookies?.[SESSION_COOKIE];
    const user = token ? this.store.sessionUser(token) : null;
    if (!user) throw new HttpError(401, "Please log in first.");
    request.user = user;
    return true;
  }
}
