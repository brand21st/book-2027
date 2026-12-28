import type { Clash } from "../../../api/src/types.ts";
import { entryTitle, opensWith, roomNames } from "@/lib/calendar";
import { dates } from "@/lib/format";
import { address } from "@/lib/query";

/** What has the nights already. Each opens in a new tab, so nothing typed here is lost. */
export default function Clashes({ slug, clashes }: { slug: string; clashes: Clash[] }) {
  return (
    <ul className="grid gap-1">
      {clashes.map((c) => (
        <li key={c.reference}>
          <a href={address("/calendar", { home: slug, from: c.checkIn, ...opensWith(c) })} target="_blank" className="font-medium underline underline-offset-4">{entryTitle(c)}<span className="sr-only"> (opens in a new tab)</span></a>
          {", "}{c.rooms && `${roomNames(c.rooms)}, `}{dates(c)}
        </li>
      ))}
    </ul>
  );
}
