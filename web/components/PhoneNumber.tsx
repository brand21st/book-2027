"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { PhoneState } from "../../api/src/types.ts";
import { call } from "@/lib/call";

const WAIT = 60;
/** +919847012345 as +91 98470 12345. */
const spaced = (phone: string) => `${phone.slice(0, 3)} ${phone.slice(3, 8)} ${phone.slice(8)}`;

/** Lets a guest confirm their number with a code, so stays booked for them by phone count too. */
export default function PhoneNumber({ phone: first, available }: PhoneState) {
  const [phone, setPhone] = useState(first);
  const [step, setStep] = useState<"shown" | "number" | "code">(first ? "shown" : "number");
  const [typed, setTyped] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [wait, setWait] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");
  const code = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function run(work: () => Promise<void>) {
    setSending(true);
    setError("");
    setNews("");
    try { await work(); } catch (e) { setError((e as Error).message); }
    setSending(false);
  }
  const send = (number: string) => run(async () => {
    const { phone: to } = await call<{ phone: string }>("/api/account/phone", { method: "POST", json: { phone: number } });
    setSentTo(to);
    setWait(WAIT);
    setStep("code");
    setNews(`We sent a code on WhatsApp to ${spaced(to)}. It works for 10 minutes.`);
    if (code.current) code.current.value = "";
  });
  const confirm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const json = { code: String(new FormData(event.currentTarget).get("code")).replace(/\D/g, "") };
    run(async () => {
      setPhone((await call<PhoneState>("/api/account/phone/confirm", { method: "POST", json })).phone);
      setStep("shown");
      setTyped("");
      setNews("Your number is confirmed.");
    });
  };
  const go = (to: typeof step) => { setStep(to); setError(""); setNews(""); };

  return (
    <section className="panel phone" aria-labelledby="phone-title">
      <h2 id="phone-title">Your phone number</h2>
      <p role="status" hidden={!news}>{news}</p>
      {step === "shown" && phone && <>
        <p><strong>{spaced(phone)}</strong></p>
        <p className="quiet">Stays booked for you by phone count towards your returning-guest discount.</p>
        {available && <div><button type="button" className="link" onClick={() => go("number")}>Change number</button></div>}
      </>}
      {step === "number" && (
        <form method="post" onSubmit={(e) => { e.preventDefault(); send(typed); }}>
          <p className="quiet" id="phone-hint">{phone ? `We'll keep ${spaced(phone)} until the new number is confirmed.` : "Booked with us by phone before? Confirm your number and those stays count towards your returning-guest discount."} We'll send a code on WhatsApp.</p>
          <label>Indian mobile number <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={30} value={typed} onChange={(e) => setTyped(e.target.value)} aria-describedby="phone-hint" /></label>
          <div className="phone-buttons">
            <button className="button" disabled={sending}>{sending ? "Sending…" : "Send code"}</button>
            {phone && <button type="button" className="link" disabled={sending} onClick={() => go("shown")}>Keep the old one</button>}
          </div>
        </form>
      )}
      {step === "code" && (
        <form method="post" onSubmit={confirm}>
          <label>Six-digit code <input ref={code} name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={7} autoFocus /></label>
          <div className="phone-buttons">
            <button className="button" disabled={sending}>{sending ? "Checking…" : "Confirm number"}</button>
            <button type="button" className="link" disabled={sending || wait > 0} onClick={() => send(sentTo)}>{wait ? `Send again in ${wait}s` : "Send again"}</button>
            <button type="button" className="link" disabled={sending} onClick={() => go("number")}>Use another number</button>
          </div>
        </form>
      )}
      {error && <p className="notice" role="alert">{error}</p>}
    </section>
  );
}
