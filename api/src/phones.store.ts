import { isNumberTaken, type Db } from "./db.js";
import { HttpError } from "./errors.js";
import { checkPassword, hashPassword } from "./passwords.js";

const TRIES = 5;
const A_DAY = 5;
const EVERYONE_A_DAY = 200;

/** Guests' phone numbers, and the codes that confirm them. */
export class PhonesStore {
  constructor(private readonly db: Db) {}

  async phone(profileId: string): Promise<string | null> {
    const [row] = await this.db.query<{ phone: string | null }>("SELECT phone FROM app.profiles WHERE id = $1", [profileId]);
    return row?.phone ?? null;
  }

  /** Keeps a new code, which replaces any earlier one, and returns its id. Refuses when too many have been asked for. */
  addCode(profileId: string, phone: string, code: string): Promise<string> {
    return this.db.tx(async (t) => {
      // One at a time, so codes asked for at the same moment can't slip past the limits.
      await t.query("SELECT pg_advisory_xact_lock(hashtext('app.phone_codes'))");
      await t.query("DELETE FROM app.phone_codes WHERE created_at < now() - interval '2 days'");
      const [sent] = await t.query<{ soon: boolean; mine: number; number: number; all: number }>(`
        SELECT coalesce(bool_or(profile_id = $1 AND created_at > now() - interval '1 minute'), false) AS soon,
          (count(*) FILTER (WHERE profile_id = $1))::int AS mine, (count(*) FILTER (WHERE phone = $2))::int AS number, count(*)::int AS all
        FROM app.phone_codes WHERE created_at > now() - interval '1 day'`, [profileId, phone]);
      if (sent!.soon) throw new HttpError(429, "We've just sent you a code. Wait a minute before asking for another.");
      if (sent!.mine >= A_DAY || sent!.number >= A_DAY) throw new HttpError(429, "That's all the codes we can send for today. Please try again tomorrow.");
      if (sent!.all >= EVERYONE_A_DAY) throw new HttpError(429, "We can't send more codes today. Please try again tomorrow.");
      await t.query("UPDATE app.phone_codes SET expires_at = now() WHERE profile_id = $1 AND expires_at > now()", [profileId]);
      const [added] = await t.query<{ id: string }>(
        "INSERT INTO app.phone_codes (profile_id, phone, hash, expires_at) VALUES ($1, $2, $3, now() + interval '10 minutes') RETURNING id", [profileId, phone, await hashPassword(code)]);
      return added!.id;
    });
  }

  /** For a code that never went out. It still counts towards the limits. */
  async endCode(id: string) {
    await this.db.query("UPDATE app.phone_codes SET expires_at = now() WHERE id = $1", [id]);
  }

  /** Saves the number the code was sent to. */
  async confirm(profileId: string, code: string): Promise<string> {
    // The try is counted before the code is looked at, so guesses sent together can't share one.
    const [found] = await this.db.query<{ id: string; phone: string; hash: string; tries: number }>(
      "UPDATE app.phone_codes SET tries = tries + 1 WHERE profile_id = $1 AND expires_at > now() AND tries < $2 RETURNING id, phone, hash, tries", [profileId, TRIES]);
    const ended = new HttpError(400, "That code has ended. Ask for a new one.");
    if (!found) throw ended;
    if (!(await checkPassword(code, found.hash))) {
      const left = TRIES - found.tries;
      throw new HttpError(400, `That code isn't right. ${left ? `You have ${left} ${left === 1 ? "try" : "tries"} left.` : "Ask for a new one."}`);
    }
    try {
      await this.db.tx(async (t) => {
        const used = await t.query("UPDATE app.phone_codes SET expires_at = now() WHERE id = $1 AND expires_at > now() RETURNING id", [found.id]);
        if (!used.length) throw ended;
        await t.query("UPDATE app.profiles SET phone = $2 WHERE id = $1", [profileId, found.phone]);
      });
    } catch (error) {
      if (isNumberTaken(error)) throw new HttpError(409, "That number is already confirmed on another account.");
      throw error;
    }
    return found.phone;
  }
}
