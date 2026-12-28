import { Catch, NotFoundException, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { HttpError } from "./errors.js";

@Catch()
export class HttpFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    if (exception instanceof HttpError) {
      return reply.status(exception.statusCode).send({
        error: exception.statusCode >= 500 ? "Something went wrong on our side." : exception.message,
      });
    }
    if (exception instanceof NotFoundException) {
      return reply.status(404).send({ error: "No such endpoint." });
    }

    request.log?.error(exception);
    return reply.status(500).send({ error: "Something went wrong on our side." });
  }
}
