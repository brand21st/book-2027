import "reflect-metadata";
import { todayInIndia } from "./dates.js";
import type { SendCode } from "./code-sender.js";
import type { Db } from "./db.js";

export async function createNestApp(
  db: Db,
  options: { today?: () => string; secure?: boolean; admin?: boolean; sendCode?: SendCode; logger?: boolean } = {},
) {
  const cookieMod = await import("@fastify/cookie");
  const cookie = cookieMod.default ?? cookieMod;
  const { NestFactory } = await import("@nestjs/core");
  const { FastifyAdapter } = await import("@nestjs/platform-fastify");
  const { AppModule } = await import("./app.module.js");
  const { HttpFilter } = await import("./http.filter.js");

  const adapter = new FastifyAdapter({ logger: Boolean(options.logger) });
  const app = await NestFactory.create(
    AppModule.forRoot({
      db,
      today: options.today ?? todayInIndia,
      secure: options.secure ?? false,
      admin: Boolean(options.admin) && !options.secure,
      sendCode: options.sendCode,
    }),
    adapter,
    { logger: options.logger ? ["error", "warn", "log"] : false, abortOnError: false },
  );
  app.setGlobalPrefix("api");
  app.useGlobalFilters(new HttpFilter());
  await app.register(cookie as Parameters<typeof app.register>[0]);
  return app;
}

/** Fastify-like app with inject(), used by tests. */
export async function buildApp(db: Db, options: { today?: () => string; secure?: boolean; admin?: boolean; sendCode?: SendCode; logger?: boolean } = {}) {
  const nest = await createNestApp(db, options);
  await nest.init();
  const fastify = nest.getHttpAdapter().getInstance();
  await fastify.ready();
  return {
    inject: fastify.inject.bind(fastify) as typeof fastify.inject,
    close: () => nest.close(),
  };
}
