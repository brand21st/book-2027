import Link from "next/link";
import { plural } from "@/lib/format";
import Icon from "./Icon";

export default function Intro({ count }: { count: number }) {
  return (
    <div className="home-intro">
      <div>
        <h1>Homes across India, priced in full</h1>
        <ul>
          <li><Icon name="calendar" size={18} />Only free dates shown</li>
          <li><Icon name="check" size={18} />Cleaning and service fees included</li>
          <li><Icon name="home" size={18} />Cancel up to the day before you arrive</li>
        </ul>
      </div>
      {count > 0 && <Link className="button second" href="/?sort=featured">Filter all {plural(count, "stay")}</Link>}
    </div>
  );
}
