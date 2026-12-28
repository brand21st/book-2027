"use client";

import { useSaved } from "@/lib/saved";
import Icon from "./Icon";

export default function SaveButton({ slug, name, text = false }: { slug: string; name: string; text?: boolean }) {
  const { slugs, toggle } = useSaved();
  const on = slugs.includes(slug);
  return (
    <button type="button" className={text ? "save text" : "save"} aria-pressed={on} aria-label={`Save ${name}`} onClick={() => toggle(slug)}>
      <Icon name="heart" size={text ? 18 : 24} />
      {text && <span>{on ? "Saved" : "Save"}</span>}
    </button>
  );
}
