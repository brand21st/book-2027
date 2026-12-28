"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/call";

export default function CancelBooking({ reference, name }: { reference: string; name: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setSending(true);
    setError("");
    try {
      await call(`/api/bookings/${reference}/cancel`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setSending(false);
    }
  }

  return (
    <div className="cancel">
      {!asking ? <button type="button" className="link" aria-label={`Cancel booking at ${name}`} onClick={() => setAsking(true)}>Cancel booking</button> : <>
        <p>Cancel your stay at {name}? The nights open up to other guests straight away.</p>
        <button type="button" className="button danger" disabled={sending} onClick={cancel}>{sending ? "Cancelling…" : "Yes, cancel it"}</button>
        <button type="button" className="button second" autoFocus disabled={sending} onClick={() => { setAsking(false); setError(""); }}>Keep it</button>
      </>}
      {error && <p className="notice" role="alert">{error}</p>}
    </div>
  );
}
