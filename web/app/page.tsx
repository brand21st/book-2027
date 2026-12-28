import Link from "next/link";
import { LANDS, type Land, type ListingCard } from "../../api/src/types.ts";
import Shelf from "@/components/Shelf";
import SortSelect from "@/components/SortSelect";
import StayCard from "@/components/StayCard";
import { getListings } from "@/lib/api";
import { isLoved, landNames, plural, shortDate } from "@/lib/format";

const PAGE = 24;
const KEYS = ["land", "place", "checkIn", "checkOut", "guests", "sort"] as const;

const landTitles: Record<Land, string> = {
  coast: "Hear the sea from bed", hills: "Wake up above the clouds", desert: "Sleep under more stars",
  backwater: "Drift for a day or two", forest: "Stay where the birds do", city: "Down an old city lane",
};

/** Rows for the landing page, mixing regions, landscapes and budgets. */
function rowsOf(stays: ListingCard[]) {
  const inLand = (land: Land) => ({ id: land, title: landTitles[land], note: undefined as string | undefined, href: `/?land=${land}`, stays: stays.filter((s) => s.land === land) });
  const inState = (state: string, title: string) => ({ id: state.toLowerCase().replace(/\W+/g, "-"), title, note: undefined, href: `/?${new URLSearchParams({ place: state })}`, stays: stays.filter((s) => s.state === state) });
  return [
    { id: "loved", title: "Homes guests love", note: "Rated 4.8 or higher by the people who stayed", href: "/?sort=rating", stays: stays.filter(isLoved).slice(0, 12) },
    inLand("coast"),
    inState("Kerala", "Stay in Kerala"),
    inState("Rajasthan", "Homes across Rajasthan"),
    inLand("hills"),
    inLand("backwater"),
    { id: "budget", title: "Under ₹3,000 a night", note: undefined, href: "/?sort=price-low", stays: stays.filter((s) => s.price < 3000) },
    inLand("forest"),
    inLand("desert"),
    inLand("city"),
    { id: "groups", title: "Room for six or more", note: undefined, href: "/?guests=6", stays: stays.filter((s) => s.guests >= 6) },
  ].filter((row) => row.stays.length > 0);
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const key of KEYS) {
    const value = raw[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const result = await getListings(query);
  if (!result.ok) return <div className="wrap page"><h1>Stays across India</h1><p className="notice" role="alert">{result.error}</p></div>;

  const stays = result.data.listings;
  if (query.size === 0) {
    return (
      <div className="wrap shelves" id="stays">
        <h1 className="hide">Stays across India</h1>
        {rowsOf(stays).map(({ stays: row, ...shelf }) => <Shelf key={shelf.id} {...shelf}>{row.map((s) => <StayCard key={s.slug} stay={s} />)}</Shelf>)}
        <p className="quiet">Prices are for two nights, before cleaning and service fees.</p>
      </div>
    );
  }

  const shown = Math.max(PAGE, Math.trunc(Number(raw.show)) || PAGE);
  const more = new URLSearchParams(query);
  more.set("show", String(shown + PAGE));
  const land = LANDS.find((l) => l === query.get("land"));
  const checkIn = query.get("checkIn"), checkOut = query.get("checkOut");
  const trip = new URLSearchParams([...query].filter(([k]) => ["checkIn", "checkOut", "guests"].includes(k))).toString();
  const where = [land && landNames[land].toLowerCase(), query.get("place")].filter(Boolean).join(", ");
  return (
    <div className="wrap page" id="stays">
      <div className="row">
        <div>
          <h1>{plural(stays.length, "stay")}{where && ` in ${where}`}</h1>
          <p className="quiet">{checkIn && checkOut ? `Free from ${shortDate(checkIn)} to ${shortDate(checkOut)}. ` : ""}Prices are before cleaning and service fees.</p>
        </div>
        <div className="row"><Link href="/">Clear search</Link><SortSelect value={query.get("sort") ?? "featured"} query={query.toString()} /></div>
      </div>
      {stays.length === 0 ? <p className="notice">Nothing matches all of that. Try other dates, fewer guests or a different landscape.</p>
        : <div className="cards">{stays.slice(0, shown).map((s) => <StayCard key={s.slug} stay={s} query={trip} />)}</div>}
      {stays.length > shown && (
        <div className="more">
          <p className="quiet">Showing {shown} of {stays.length}</p>
          <Link className="button" href={`/?${more}`} scroll={false}>Show more stays</Link>
        </div>
      )}
    </div>
  );
}
