import Link from "next/link";
import type { CSSProperties } from "react";
import type { ListingCard } from "../../api/src/types.ts";
import { plural, rupees } from "@/lib/format";
import { cardHref } from "@/lib/offer";
import StayCard from "./StayCard";

/** A real card, and its price built up in steps that widen like the ones in the logo. */
export default function PriceSteps({ stay }: { stay: ListingCard }) {
  const { nights, nightly, subtotal, cleaning, service, total } = stay.offer;
  const steps = [
    [`${plural(nights, "night")} at ${rupees(nightly)}`, rupees(subtotal)],
    ["Cleaning", `+ ${rupees(cleaning)}`],
    ["Service fee", `+ ${rupees(service)}`],
    ["Total, as on the card", rupees(total)],
  ];
  return (
    <section className="price-steps" aria-labelledby="price-steps">
      <header>
        <h2 id="price-steps">The price on the card is the whole price</h2>
        <p>Cleaning and service fees are already in it. Here is how {stay.name} adds up.</p>
      </header>
      <StayCard stay={stay} />
      <div>
        <dl>{steps.map(([label, value], i) => <div key={label} className="price-step" style={{ "--i": i } as CSSProperties}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <Link className="button" href={cardHref(stay)}>See {stay.name}</Link>
      </div>
    </section>
  );
}
