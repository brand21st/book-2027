import type { Db } from "./db.js";
import type { Listing, ListingDetail, Photo, Review } from "./types.js";

export type StoredStay = Listing & { id: string; map: ListingDetail["map"] };

type StayRow = Omit<StoredStay, "arrival" | "host" | "map" | "photos" | "reviews"> & {
  arrival_from: string; arrival_time: string; host_name: string; host_since: number; host_note: string; lat: number | null; lng: number | null;
};

export class StaysStore {
  constructor(private readonly db: Db) {}

  /** Every stay guests can see, in the owner's order. */
  live() {
    return this.load("status = 'live'", []);
  }

  async find(slug: string): Promise<StoredStay | null> {
    return (await this.load("status = 'live' AND slug = $1", [slug]))[0] ?? null;
  }

  private async load(where: string, params: unknown[]): Promise<StoredStay[]> {
    const wanted = `(SELECT id FROM app.stays WHERE ${where})`;
    const [stays, photos, reviews] = await Promise.all([
      this.db.query<StayRow>(`
        SELECT id, slug, name, place, state, land, kind, price, cleaning, guests, bedrooms, beds, baths, arrival_from, arrival_time,
          summary, about, amenities, rules, host_name, host_since, host_note, lat, lng
        FROM app.stays WHERE ${where} ORDER BY position, created_at, slug`, params),
      this.db.query<Photo & { stay_id: string }>(`SELECT stay_id, src, alt, caption FROM app.stay_photos WHERE stay_id IN ${wanted} ORDER BY position`, params),
      this.db.query<Review & { stay_id: string }>(`SELECT stay_id, name, month, stars, text FROM app.reviews WHERE visible AND stay_id IN ${wanted} ORDER BY position, id`, params),
    ]);
    const photosOf = Map.groupBy(photos, (p) => p.stay_id);
    const reviewsOf = Map.groupBy(reviews, (r) => r.stay_id);
    return stays.map(({ arrival_from, arrival_time, host_name, host_since, host_note, lat, lng, ...stay }) => ({
      ...stay,
      arrival: { from: arrival_from, time: arrival_time },
      host: { name: host_name, since: host_since, note: host_note },
      map: lat === null || lng === null ? null : { lat, lng },
      photos: (photosOf.get(stay.id) ?? []).map(({ stay_id: _, ...photo }) => photo),
      reviews: (reviewsOf.get(stay.id) ?? []).map(({ stay_id: _, ...review }) => review),
    }));
  }
}
