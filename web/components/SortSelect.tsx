import { sorts, type Sort } from "@/lib/filters";

export default function SortSelect({ value, onChange }: { value: Sort; onChange: (next: Sort) => void }) {
  return (
    <label className="sort">Sort by
      <select value={value} onChange={(e) => onChange(e.target.value as Sort)}>
        {Object.entries(sorts).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
  );
}
