import type { Land, LandingRow, RowFilter } from "../types.js";

const row = (id: string, title: string, filter: RowFilter, note: string | null = null): LandingRow => ({ id, title, note, kind: "filter", filter });
const inLand = (land: Land, title: string) => row(land, title, { land });

/** The landing page's first rows, mixing regions, landscapes and budgets. */
export const landingRows: LandingRow[] = [
  row("loved", "Homes guests love", { loved: true, limit: 12 }, "Rated 4.8 or higher by the people who stayed"),
  inLand("coast", "Hear the sea from bed"),
  row("kerala", "Stay in Kerala", { state: "Kerala" }),
  row("rajasthan", "Homes across Rajasthan", { state: "Rajasthan" }),
  inLand("hills", "Wake up above the clouds"),
  inLand("backwater", "Drift for a day or two"),
  row("budget", "Under ₹3,000 a night", { maxPrice: 2999 }, "Nightly rate, before cleaning and service fees"),
  inLand("forest", "Stay where the birds do"),
  inLand("desert", "Sleep under more stars"),
  inLand("city", "Down an old city lane"),
  row("groups", "Room for six or more", { minGuests: 6 }),
];
