import { Catch, NotFoundException, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { isUnreachable } from "./db.js";
import { HttpError } from "./errors.js";

@Catch()
export class HttpFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    if (exception instanceof HttpError) {
      return reply.status(exception.statusCode).send({
        error: exception.statusCode === 500 ? "Something went wrong on our side." : exception.message,
        ...exception.extra,
      });
    }
    if (exception instanceof NotFoundException) {
      return reply.status(404).send({ error: "No such endpoint." });
    }

    request.log?.error(exception);
    if (isUnreachable(exception)) {
      return reply.status(503).send({ error: "We can't reach the booking service right now. Please try again in a minute." });
    }
    return reply.status(500).send({ error: "Something went wrong on our side." });
  }
}
