import type { Metadata } from "next";
import SavedList from "@/components/SavedList";
import { getListings } from "@/lib/api";

export const metadata: Metadata = { title: "Saved stays" };

export default async function SavedPage() {
  const result = await getListings(new URLSearchParams());
  return (
    <div className="wrap stay">
      <h1>Saved stays</h1>
      <p className="quiet">Kept in this browser only.</p>
      {result.ok ? <SavedList stays={result.data.listings} /> : <p className="notice" role="alert">{result.error}</p>}
    </div>
  );
}
