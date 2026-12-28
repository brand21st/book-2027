import { Inject, Injectable } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { AccountsStore, SESSION_DAYS } from "./accounts.store.js";
import { HttpError } from "./errors.js";
import { checkPassword, hashPassword } from "./passwords.js";
import { COOKIE_SECURE, SESSION_COOKIE } from "./tokens.js";
import type { User } from "./types.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRIES = 10;

@Injectable()
export class AccountsService {
  private readonly tries = new Map<string, number[]>();

  constructor(
    @Inject(AccountsStore) private readonly store: AccountsStore,
    @Inject(COOKIE_SECURE) private readonly secure: boolean,
  ) {}

  private cookieOptions() {
    return { path: "/", httpOnly: true, sameSite: "lax" as const, secure: this.secure };
  }

  private tidy(email: string) {
    return email.trim().toLowerCase();
  }

  // Never return the reply from an async function: it only settles once the response is sent.
  async logIn(reply: FastifyReply, user: User) {
    reply.setCookie(SESSION_COOKIE, await this.store.startSession(user.id), {
      ...this.cookieOptions(),
      maxAge: SESSION_DAYS * 86_400,
    });
  }

  async signUp(reply: FastifyReply, input: { name: string; email: string; password: string }) {
    const user = await this.store.add(input.name.trim(), this.tidy(input.email), await hashPassword(input.password));
    if (!user) throw new HttpError(409, "There's already an account with that email. Try logging in.");
    await this.logIn(reply, user);
    return user;
  }

  async session(reply: FastifyReply, email: string, password: string) {
    const key = this.tidy(email);
    const now = Date.now();
    const recent = (this.tries.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= MAX_TRIES) throw new HttpError(429, "Too many tries for this account. Please wait 15 minutes.");
    recent.push(now);
    this.tries.set(key, recent);

    const found = await this.store.findLogin(key);
    const right = await checkPassword(password, found?.password);
    if (!found || !right) throw new HttpError(401, "That email and password don't match.");
    await this.logIn(reply, found.user);
    return found.user;
  }

  async logOut(reply: FastifyReply, token?: string) {
    if (token) await this.store.endSession(token);
    reply.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }
}
