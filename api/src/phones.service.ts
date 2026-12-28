import { randomInt } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import type { SendCode } from "./code-sender.js";
import { HttpError } from "./errors.js";
import { indianMobile } from "./phone.js";
import { PhonesStore } from "./phones.store.js";
import { SiteStore } from "./site.store.js";
import { SEND_CODE } from "./tokens.js";
import type { PhoneState, User } from "./types.js";

@Injectable()
export class PhonesService {
  constructor(
    @Inject(PhonesStore) private readonly phones: PhonesStore,
    @Inject(SiteStore) private readonly site: SiteStore,
    @Inject(SEND_CODE) private readonly sendCode: SendCode | null,
  ) {}

  /** A number only helps with loyalty levels, so it isn't asked for while they're off. */
  private async available() {
    return !!this.sendCode && (await this.site.loyalty()).on;
  }

  async state(user: User): Promise<PhoneState> {
    const [phone, available] = await Promise.all([this.phones.phone(user.id), this.available()]);
    return { phone, available };
  }

  async ask(user: User, typed: string) {
    if (!this.sendCode || !(await this.available())) throw new HttpError(503, "We can't confirm phone numbers right now.");
    const phone = indianMobile(typed);
    if (!phone) throw new HttpError(400, "Enter a 10-digit Indian mobile number.");
    const code = String(randomInt(1_000_000)).padStart(6, "0");
    const id = await this.phones.addCode(user.id, phone, code);
    try {
      await this.sendCode(phone, code);
    } catch (error) {
      console.error("Couldn't send a code:", (error as Error).message);
      await this.phones.endCode(id);
      throw new HttpError(503, "We couldn't send the code. Please try again in a minute.");
    }
    return { phone };
  }

  async confirm(user: User, code: string): Promise<PhoneState> {
    return { phone: await this.phones.confirm(user.id, code), available: await this.available() };
  }
}
