"use client";

import { useEffect, useState } from "react";
import { useSaved } from "@/lib/saved";
import { say } from "@/lib/toast";
import Icon from "./Icon";

export default function SaveButton({ slug, name, text = false }: { slug: string; name: string; text?: boolean }) {
  const { slugs, toggle } = useSaved();
  const [pop, setPop] = useState(false);
  const on = slugs.includes(slug);

  // A timer, not animationend: that never fires for people who turn motion off.
  useEffect(() => {
    if (!pop) return;
    const timer = setTimeout(() => setPop(false), 300);
    return () => clearTimeout(timer);
  }, [pop]);

  const press = () => {
    const result = toggle(slug);
    setPop(result === "saved");
    if (result === "saved") say({ text: "Saved in this browser", link: { label: "View saved", href: "/saved" } });
    else if (result === "removed") say({ text: "Removed from saved", undo: () => { toggle(slug); } });
    else say({ text: "Your browser is blocking storage, so we couldn't save this." });
  };
  return (
    <button type="button" className={`save${text ? " text" : ""}${pop ? " pop" : ""}`} aria-pressed={on} aria-label={`Save ${name}`} onClick={press}>
      <Icon name="heart" size={text ? 18 : 24} />
      {text && <span>{on ? "Saved" : "Save"}</span>}
    </button>
  );
}
