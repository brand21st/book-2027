"use client";

import { call } from "@/lib/call";

export default function LogOut() {
  return (
    <button type="button" className="link" onClick={async () => {
      try {
        await call("/api/session", { method: "DELETE" });
        window.location.assign("/");
      } catch (e) {
        window.alert((e as Error).message);
      }
    }}>Log out</button>
  );
}
