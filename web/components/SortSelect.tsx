"use client";

import { useRouter } from "next/navigation";

export default function SortSelect({ value, query }: { value: string; query: string }) {
  const router = useRouter();
  return (
    <label className="sort">Sort by
      <select value={value} onChange={(e) => {
        const next = new URLSearchParams(query);
        next.set("sort", e.target.value);
        router.push(`/?${next}#stays`, { scroll: false });
      }}>
        <option value="featured">Our order</option>
        <option value="price-low">Price, low to high</option>
        <option value="price-high">Price, high to low</option>
        <option value="rating">Guest rating</option>
      </select>
    </label>
  );
}
