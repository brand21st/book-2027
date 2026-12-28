import type { Db } from "./db.js";
import type { BookingSettings, LandingRow, Loyalty, RowFilter, SiteContent } from "./types.js";

interface Settings {
  seo: Pick<SiteContent, "title" | "description">;
  tabs: (SiteContent["tabs"][number] & { visible: boolean })[];
  footer: SiteContent["footer"];
  contact: SiteContent["contact"];
  booking: BookingSettings;
  loyalty: Loyalty;
}

/** Used for anything the database doesn't have yet. */
export const DEFAULT_SITE: Settings = {
  seo: {
    title: "Otla: stays with a front step",
    description: "Homes across India to stay in, from the coast to the high hills. See real availability and the full price before you book.",
  },
  tabs: [
    { land: "coast", label: "Coast", visible: true },
    { land: "hills", label: "Hills", visible: true },
    { land: "desert", label: "Desert", visible: true },
    { land: "backwater", label: "Backwaters", visible: true },
    { land: "forest", label: "Forest", visible: true },
    { land: "city", label: "Old city", visible: true },
  ],
  footer: {
    bookingSteps: [
      "Pick nights that are free on the calendar.",
      "See the whole price, with cleaning and service fees.",
      "Reserve. You can cancel up to the day before you arrive.",
    ],
    note: "Demo site. The homes, hosts and reviews are invented, and no payment is taken.",
  },
  contact: { email: "", phone: "" },
  booking: { servicePercent: 8, maxNights: 30 },
  loyalty: { on: true, tiers: [{ name: "Regular", stays: 2, percent: 5 }, { name: "Favourite", stays: 5, percent: 10 }, { name: "Family", stays: 10, percent: 15 }] },
};

type RowRecord = Pick<LandingRow, "id" | "title" | "note" | "kind"> & { settings: RowFilter & { slugs?: string[] } };

export class SiteStore {
  constructor(private readonly db: Db) {}

  private async settings<K extends keyof Settings>(keys: K[]): Promise<Pick<Settings, K>> {
    const rows = await this.db.query<{ key: K; value: Settings[K] }>("SELECT key, value FROM app.site_settings WHERE key = ANY($1::text[])", [keys]);
    const saved = new Map(rows.map((r) => [r.key, r.value]));
    return Object.fromEntries(keys.map((key) => [key, saved.get(key) ?? DEFAULT_SITE[key]])) as Pick<Settings, K>;
  }

  async content(): Promise<SiteContent> {
    const [{ seo, tabs, footer, contact }, rows] = await Promise.all([
      this.settings(["seo", "tabs", "footer", "contact"]),
      this.db.query<RowRecord>("SELECT id, title, note, kind, settings FROM app.landing_rows WHERE visible ORDER BY position, id"),
    ]);
    return {
      ...seo,
      tabs: tabs.filter((t) => t.visible).map(({ land, label }) => ({ land, label })),
      rows: rows.map(({ kind, settings, ...row }) => kind === "picked" ? { ...row, kind, slugs: settings.slugs ?? [] } : { ...row, kind, filter: settings }),
      footer,
      contact,
    };
  }

  async booking() {
    return (await this.settings(["booking"])).booking;
  }

  async loyalty() {
    return (await this.settings(["loyalty"])).loyalty;
  }
}
