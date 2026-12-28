"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Fetches the page's data again when its tab is looked at again, and each minute while it's open. */
export function useFresh(paused: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (paused) return;
    const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 60_000);
    return () => { document.removeEventListener("visibilitychange", refresh); clearInterval(timer); };
  }, [paused, router]);
}
