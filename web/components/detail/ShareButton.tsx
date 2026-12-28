"use client";

import { useEffect, useState } from "react";
import Icon from "../Icon";

export default function ShareButton({ name }: { name: string }) {
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(timer);
  }, [note]);

  async function share() {
    const url = location.origin + location.pathname; // leaves the guest's own dates out
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: name, url }); return; }
      catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); setNote("Link copied"); }
    catch { setNote("Couldn't copy. Use the address bar."); }
  }

  return (
    <>
      <span className="d-note" role="status">{note}</span>
      <button type="button" className="save text" aria-label={`Share ${name}`} onClick={share}>
        <Icon name="share" size={18} />
        <span>Share</span>
      </button>
    </>
  );
}
