import Link from "next/link";
import { LANDS } from "../../api/src/types.ts";
import Shelf from "@/components/Shelf";
import SortSelect from "@/components/SortSelect";
import StayCard from "@/components/StayCard";
import { getListings, getSite } from "@/lib/api";
import { landNames, plural, shortDate } from "@/lib/format";
import { fillRow } from "@/lib/rows";

const PAGE = 24;
const KEYS = ["land", "place", "checkIn", "checkOut", "guests", "sort"] as const;

export default async function Home({ searchParams }: PageProps<"/">) {
  const raw = await searchParams;
  const query = new URLSearchParams();
  for (const key of KEYS) {
    const value = raw[key];
    if (typeof value === "string" && value) query.set(key, value);
  }
  const [result, site] = await Promise.all([getListings(query), getSite()]);
  if (!result.ok) return <div className="wrap page"><h1>Stays across India</h1><p className="notice" role="alert">{result.error}</p></div>;

  const stays = result.data.listings;
  if (query.size === 0) {
    const rows = (site?.rows ?? []).map((row) => ({ ...row, ...fillRow(row, stays) })).filter((row) => row.stays.length > 0);
    return (
      <div className="wrap shelves" id="stays">
        <h1 className="hide">Stays across India</h1>
        {rows.map((row) => <Shelf key={row.id} id={row.id} title={row.title} note={row.note ?? undefined} href={row.href}>{row.stays.map((s) => <StayCard key={s.slug} stay={s} />)}</Shelf>)}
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
  const where = [land && (site?.tabs.find((t) => t.land === land)?.label ?? landNames[land]).toLowerCase(), query.get("place")].filter(Boolean).join(", ");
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
