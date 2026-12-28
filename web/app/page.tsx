import { LANDS } from "../../api/src/types.ts";
import Intro from "@/components/Intro";
import PriceSteps from "@/components/PriceSteps";
import Results from "@/components/Results";
import Shelf from "@/components/Shelf";
import StayCard from "@/components/StayCard";
import { getListings, getSite } from "@/lib/api";
import { loved, readFilters } from "@/lib/filters";
import { landNames, shortDate } from "@/lib/format";
import { exampleStay, weekendRow } from "@/lib/offer";
import { fillRow } from "@/lib/rows";
import "./filters.css";
import "./home.css";

const KEYS = ["land", "place", "checkIn", "checkOut", "guests", "sort"] as const;

export default async function Home({ searchParams }: PageProps<"/">) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const key of KEYS) {
    const value = raw[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  // Sorting happens in the browser with the other filters, so the API is only asked for matching stays.
  const search = new URLSearchParams(query);
  search.delete("sort");
  const [result, site] = await Promise.all([getListings(search), getSite()]);
  if (!result.ok) return <div className="wrap page"><h1>Stays across India</h1><p className="notice" role="alert">{result.error}</p></div>;

  const stays = result.data.listings;
  if (query.size === 0) {
    const rows = (site?.rows ?? []).map((row) => ({ ...row, ...fillRow(row, stays) })).filter((row) => row.stays.length > 0);
    const shelves = rows.map((row, r) => (
      <Shelf key={row.id} id={row.id} title={row.title} note={row.note ?? undefined} href={row.href}>
        {row.stays.map((s, i) => <StayCard key={s.slug} stay={s} badge={row.kind !== "filter" || !row.filter.loved} preload={r === 0 && i < 2} />)}
      </Shelf>
    ));
    const weekend = weekendRow(stays), example = exampleStay(stays);
    return (
      <div className="wrap shelves" id="stays">
        <Intro count={stays.length} />
        {!stays.length && <p className="notice">No homes are listed yet. Please check back soon.</p>}
        {/* These two hold their place by position, because the owner can reorder and hide the other rows. */}
        {shelves[0]}
        {weekend && <Shelf id="free-weekend" title={weekend.title} href={weekend.href}>{weekend.stays.map((s) => <StayCard key={s.slug} stay={s} />)}</Shelf>}
        {shelves[1]}
        {example && <PriceSteps stay={example} />}
        {shelves.slice(2)}
        {stays.length > 0 && <p className="quiet">Prices include cleaning and service fees.</p>}
      </div>
    );
  }

  const land = LANDS.find((l) => l === query.get("land"));
  const checkIn = query.get("checkIn"), checkOut = query.get("checkOut");
  const where = [land && (site?.tabs.find((t) => t.land === land)?.label ?? landNames[land]).toLowerCase(), query.get("place")].filter(Boolean).join(", ");
  return (
    <Results key={search.toString()} stays={stays} search={search.toString()} initial={readFilters(raw)} where={where}
      dates={checkIn && checkOut ? `Free from ${shortDate(checkIn)} to ${shortDate(checkOut)}. ` : ""} />
  );
}
