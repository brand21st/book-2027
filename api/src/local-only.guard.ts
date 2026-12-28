import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { HttpError } from "./errors.js";

const THIS_COMPUTER = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/**
 * Stands in for the admin login until that exists: only a direct call from this computer gets through.
 * The guest site passes on /api calls from anyone who can open it, so anything passed on is refused.
 */
@Injectable()
export class LocalOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { headers, socket } = context.switchToHttp().getRequest<FastifyRequest>();
    const passedOn = Object.keys(headers).some((name) => name === "forwarded" || name.startsWith("x-forwarded-"));
    const localName = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(headers.host ?? "");
    if (passedOn || !localName || !THIS_COMPUTER.has(socket.remoteAddress ?? "")) throw new HttpError(403, "The admin panel only works on the owner's computer.");
    return true;
  }
}
