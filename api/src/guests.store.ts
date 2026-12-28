import { createHash } from "node:crypto";
import type { Db } from "./db.js";
import { tierFor, type OpenDiscount } from "./discounts.js";
import type { GiveDiscountDto, SaveLoyaltyDto } from "./dto.js";
import { HttpError } from "./errors.js";
import { indiaTime, KIND, STATE, takesNights } from "./nights.js";
import { SiteStore } from "./site.store.js";
import { GUEST_GROUPS, type AdminGuest, type AdminGuestDetail, type AdminGuestPage, type GivenDiscount, type GuestGroup, type GuestSort, type GuestStay, type GuestSummary, type Loyalty, type SavedLoyalty } from "./types.js";

type Row = Omit<AdminGuest, "tier">;

// One row for each person, from accounts and from bookings the owner made. Takes today's date as $1.
const DONE = "b.status = 'confirmed' AND b.check_out <= $1::date";
const PEOPLE = `
  WITH totals AS (
    SELECT g.key,
      count(*) FILTER (WHERE ${DONE}) AS stays,
      count(*) FILTER (WHERE b.status = 'confirmed' AND b.check_out > $1::date) AS coming,
      count(*) FILTER (WHERE b.status = 'cancelled') AS cancelled,
      sum(b.check_out - b.check_in) FILTER (WHERE ${DONE}) AS nights,
      sum(b.total) FILTER (WHERE b.status = 'confirmed') AS value,
      sum(b.total) FILTER (WHERE ${DONE}) AS done_value,
      sum(b.discount) FILTER (WHERE b.status = 'confirmed') AS saved,
      max(b.check_in) FILTER (WHERE b.status = 'confirmed' AND b.check_in <= $1::date) AS last_stay,
      min(b.check_in) FILTER (WHERE b.status = 'confirmed' AND b.check_in > $1::date) AS next_stay,
      max(b.created_at) AS booked_at,
      (array_agg(b.contact_name ORDER BY b.created_at DESC) FILTER (WHERE b.contact_name IS NOT NULL))[1] AS contact_name,
      (array_agg(b.contact_phone ORDER BY b.created_at DESC) FILTER (WHERE b.contact_phone IS NOT NULL))[1] AS contact_phone
    FROM app.booking_guests g JOIN app.bookings b ON b.id = g.booking_id
    WHERE b.status IN ('confirmed', 'cancelled') GROUP BY g.key
  ), people AS (
    SELECT coalesce(t.key, 'a-' || p.id::text) AS key, p.id IS NOT NULL AS account, coalesce(p.name, t.contact_name) AS name, p.email, coalesce(p.phone, t.contact_phone) AS phone,
      coalesce(t.stays, 0)::int AS stays, coalesce(t.coming, 0)::int AS coming, coalesce(t.cancelled, 0)::int AS cancelled, coalesce(t.nights, 0)::int AS nights,
      coalesce(t.value, 0)::float8 AS value, coalesce(t.done_value, 0)::float8 AS "doneValue", coalesce(t.saved, 0)::float8 AS saved,
      t.last_stay::text AS "lastStay", t.next_stay::text AS "nextStay", coalesce(t.booked_at, p.created_at) AS latest,
      left(${indiaTime("p.created_at")}, 10) AS joined
    FROM totals t FULL JOIN app.profiles p ON t.key = 'a-' || p.id::text
  )`;
const SHOWN = `key, account, name, email, phone, stays, coming, cancelled, nights, value, "doneValue", saved, "lastStay", "nextStay", joined`;
const IN_GROUP: Record<GuestGroup, string> = { all: "true", repeat: "stays + coming >= 2", coming: "coming > 0", none: "stays + coming = 0" };
const ORDER: Record<GuestSort, string> = { value: "value DESC, stays DESC", stays: "stays DESC, value DESC", recent: "latest DESC", name: "lower(name)" };

/** Not used by a booking that stands, not removed, and not past its last day. Takes today's date as $1. */
const USED_BY = "(SELECT b.reference FROM app.bookings b WHERE b.discount_id = d.id AND b.status IN ('held', 'confirmed'))";
const versionOf = ({ on, tiers }: Loyalty) => createHash("sha256").update(JSON.stringify([on, tiers.map((t) => [t.name, t.stays, t.percent])])).digest("hex").slice(0, 16);

export interface GuestFilter { q?: string; group?: GuestGroup; sort?: GuestSort; page?: number; size?: number }

/** Guests as the owner sees them, and what they get off. */
export class GuestsStore {
  private readonly site: SiteStore;

  constructor(private readonly db: Db) {
    this.site = new SiteStore(db);
  }

  async guests(today: string, { q = "", group = "all", sort = "value", page = 1, size = 20 }: GuestFilter): Promise<AdminGuestPage> {
    const text = q.trim();
    const digits = text.replace(/\D/g, "");
    const like = text ? `%${text.replace(/[\\%_]/g, "\\$&")}%` : null;
    // A phone number is found however it's spaced.
    const phone = digits.length >= 4 && /^[\d\s+()-]+$/.test(text) ? `%${digits.slice(-10)}%` : null;
    const matching = `($2::text IS NULL OR concat_ws(' ', name, email, phone) ILIKE $2 OR regexp_replace(phone, '\\D', '', 'g') LIKE $3)`;
    const params = [today, like, phone];
    const [loyalty, [counts], [summary], top] = await Promise.all([
      this.site.loyalty(),
      this.db.query<AdminGuestPage["counts"]>(`${PEOPLE} SELECT ${GUEST_GROUPS.map((g) => `(count(*) FILTER (WHERE ${IN_GROUP[g]}))::int AS "${g}"`).join(", ")} FROM people WHERE ${matching}`, params),
      this.db.query<GuestSummary>(`${PEOPLE}
        SELECT (count(*) FILTER (WHERE stays + coming > 0))::int AS booked, (count(*) FILTER (WHERE stays + coming >= 2))::int AS repeat,
          coalesce(sum(value), 0)::float8 AS value, coalesce(sum(value) FILTER (WHERE stays + coming >= 2), 0)::float8 AS "repeatValue", coalesce(sum(saved), 0)::float8 AS saved,
          (SELECT count(*)::int FROM app.discounts d WHERE d.removed_at IS NULL AND (d.expires_on IS NULL OR d.expires_on >= $1::date) AND ${USED_BY} IS NULL) AS "openDiscounts"
        FROM people`, [today]),
      this.db.query<Row>(`${PEOPLE} SELECT ${SHOWN} FROM people WHERE value > 0 ORDER BY ${ORDER.value}, key LIMIT 5`, [today]),
    ]);
    const total = counts![group];
    const pages = Math.max(1, Math.ceil(total / size));
    const shown = Math.min(page, pages);
    const rows = await this.db.query<Row>(`${PEOPLE} SELECT ${SHOWN} FROM people WHERE ${matching} AND ${IN_GROUP[group]} ORDER BY ${ORDER[sort]}, key LIMIT $4 OFFSET $5`, [...params, size, (shown - 1) * size]);
    const withTier = (guest: Row): AdminGuest => ({ ...guest, tier: tierFor(guest.stays, loyalty) });
    return { guests: rows.map(withTier), top: top.map(withTier), total, page: shown, pages, counts: counts!, summary: summary!, loyalty: { ...loyalty, version: versionOf(loyalty) } };
  }

  async guest(today: string, key: string): Promise<AdminGuestDetail> {
    const [[found], loyalty] = await Promise.all([
      this.db.query<Row>(`${PEOPLE} SELECT ${SHOWN} FROM people WHERE key = $2`, [today, key]),
      this.site.loyalty(),
    ]);
    if (!found) throw new HttpError(404, "We couldn't find that guest.");
    const [history, discounts] = await Promise.all([
      this.db.query<GuestStay>(`
        SELECT b.reference, ${KIND} AS kind, ${STATE} AS state, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.total, b.discount, s.name AS stay, s.place
        FROM app.booking_guests g JOIN app.bookings b ON b.id = g.booking_id JOIN app.stays s ON s.id = b.stay_id
        WHERE g.key = $2 AND (b.status = 'cancelled' OR ${takesNights("b")}) ORDER BY b.check_in DESC, b.reference`, [today, key]),
      found.account ? this.given(today, key.slice(2)) : [],
    ]);
    const next = loyalty.on ? loyalty.tiers.filter((t) => t.stays > found.stays).sort((a, b) => a.stays - b.stays)[0] ?? null : null;
    return { ...found, tier: tierFor(found.stays, loyalty), next, loyaltyOn: loyalty.on, today, history, discounts };
  }

  /** What decides a signed-in guest's price: their completed stays, and one-off discounts they can still use. */
  async standing(profileId: string, today: string): Promise<{ stays: number; open: OpenDiscount[]; loyalty: Loyalty }> {
    const [[count], given, loyalty] = await Promise.all([
      // The list of ids only narrows it down, so an index can be used. The view still decides whose booking it is.
      this.db.query<{ stays: number }>(`
        SELECT count(*)::int AS stays FROM app.booking_guests g JOIN app.bookings b ON b.id = g.booking_id
        WHERE g.profile_id = $2 AND ${DONE} AND g.booking_id IN (
          SELECT id FROM app.bookings WHERE profile_id = $2
          UNION ALL SELECT o.id FROM app.profiles me JOIN app.bookings o ON o.profile_id IS NULL AND app.phone_key(o.contact_phone) = app.phone_key(me.phone) WHERE me.id = $2)`, [today, profileId]),
      this.given(today, profileId),
      this.site.loyalty(),
    ]);
    return { stays: count!.stays, open: given.filter((d) => d.state === "open"), loyalty };
  }

  async give(today: string, key: string, { kind, value, label, expiresOn }: GiveDiscountDto) {
    if (kind === "percent" && value > 100) throw new HttpError(400, "A percentage can't be more than 100.");
    if (expiresOn && expiresOn < today) throw new HttpError(400, "The last day can't be before today.");
    if (!/^a-[0-9a-f-]{36}$/.test(key)) throw new HttpError(400, "Only guests with an Otla account can have a discount.");
    const added = await this.db.query(`
      INSERT INTO app.discounts (profile_id, kind, value, label, expires_on) SELECT id, $2, $3, $4, $5::date FROM app.profiles WHERE id::text = $1 RETURNING id`,
    [key.slice(2), kind, value, label || "Your discount", expiresOn ?? null]);
    if (!added.length) throw new HttpError(404, "We couldn't find that guest.");
    return this.guest(today, key);
  }

  /** Bookings already made with it keep their price. */
  async remove(today: string, id: string) {
    const [row] = await this.db.query<{ key: string }>(`
      UPDATE app.discounts d SET removed_at = now() WHERE d.id = $1 AND d.removed_at IS NULL AND ${USED_BY} IS NULL RETURNING 'a-' || d.profile_id::text AS key`, [id]);
    if (!row) throw new HttpError(409, "This discount has already been used or removed.");
    return this.guest(today, row.key);
  }

  /** Saves the levels, unless they changed since the owner opened them. Bookings already made keep their price. */
  saveLoyalty({ version, on, tiers }: SaveLoyaltyDto): Promise<SavedLoyalty> {
    const next: Loyalty = { on, tiers: tiers.map(({ name, stays, percent }) => ({ name, stays, percent })).sort((a, b) => a.stays - b.stays) };
    for (const [i, tier] of next.tiers.entries()) {
      const before = next.tiers[i - 1];
      if (before?.stays === tier.stays) throw new HttpError(400, "Two levels need the same number of stays. Change one of them.");
      if (before && before.percent > tier.percent) throw new HttpError(400, `${tier.name} takes more stays than ${before.name}, so it can't give less off.`);
    }
    if (new Set(next.tiers.map((t) => t.name.toLowerCase())).size < next.tiers.length) throw new HttpError(400, "Two levels have the same name. Change one of them.");
    return this.db.tx(async (t) => {
      // Two saves at once take turns, even before there's a row to lock.
      await t.query("SELECT pg_advisory_xact_lock(hashtext('app.loyalty'))");
      const now = await new SiteStore(t).loyalty();
      if (versionOf(now) !== version) throw new HttpError(409, "The levels were changed after you opened them.", { latest: { ...now, version: versionOf(now) } });
      await t.query("INSERT INTO app.site_settings (key, value) VALUES ('loyalty', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = excluded.value", [JSON.stringify(next)]);
      return { ...next, version: versionOf(next) };
    });
  }

  private given(today: string, profileId: string) {
    return this.db.query<GivenDiscount>(`
      SELECT id, kind, value, label, "expiresOn", "usedBy",
        CASE WHEN "usedBy" IS NOT NULL THEN 'used' WHEN removed_at IS NOT NULL THEN 'removed' WHEN "expiresOn" < $1 THEN 'ended' ELSE 'open' END AS state
      FROM (SELECT d.id, d.kind, d.value, d.label, d.expires_on::text AS "expiresOn", d.removed_at, d.created_at, ${USED_BY} AS "usedBy" FROM app.discounts d WHERE d.profile_id::text = $2) x
      ORDER BY created_at DESC, id`, [today, profileId]);
  }
}
