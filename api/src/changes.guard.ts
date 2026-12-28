import { type CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { HttpError } from "./errors.js";

/**
 * Any website open in the owner's browser can send requests to this computer. It can't add this header without asking first,
 * and nothing here ever says yes. The panel's own server adds it, and a server sends no Origin.
 */
@Injectable()
export class ChangesGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { method, headers } = context.switchToHttp().getRequest<FastifyRequest>();
    if (method !== "GET" && (headers["x-otla-admin"] !== "1" || headers.origin !== undefined)) throw new HttpError(403, "Changes only work from the admin panel.");
    return true;
  }
}
