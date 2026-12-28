import "reflect-metadata";
import { todayInIndia } from "./dates.js";
import type { Store } from "./store.js";

export async function createNestApp(
  store: Store,
  options: { today?: () => string; secure?: boolean; logger?: boolean } = {},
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
      store,
      today: options.today ?? todayInIndia,
      secure: options.secure ?? false,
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
export async function buildApp(store: Store, options: { today?: () => string; secure?: boolean; logger?: boolean } = {}) {
  const nest = await createNestApp(store, options);
  await nest.init();
  const fastify = nest.getHttpAdapter().getInstance();
  await fastify.ready();
  return {
    inject: fastify.inject.bind(fastify) as typeof fastify.inject,
    close: () => nest.close(),
  };
}
