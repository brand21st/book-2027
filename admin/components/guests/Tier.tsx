import { Award } from "lucide-react";
import type { LoyaltyTier } from "../../../api/src/types.ts";
import { Badge } from "@/components/ui/badge";

/** A guest's loyalty level and what it takes off. */
export default function Tier({ tier }: { tier: LoyaltyTier | null }) {
  if (!tier) return null;
  return <Badge className="gap-1 bg-[#eceafd] text-[#463b91] dark:bg-[#2c2848] dark:text-[#c9c1fa]"><Award aria-hidden="true" />{tier.name}, {tier.percent}% off</Badge>;
}
