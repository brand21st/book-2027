"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { call } from "@/lib/call";

/** Only ever send people to a page on this site after logging in. */
function safeNext(next: string) {
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin === window.location.origin) return url.href;
  } catch { /* fall through */ }
  return "/bookings";
}

export default function AccountForm({ mode, next }: { mode: "login" | "signup"; next: string }) {
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const signup = mode === "signup";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const json = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    setError("");
    try {
      await call(signup ? "/api/account" : "/api/session", { method: "POST", json });
      window.location.assign(safeNext(next));
    } catch (e) {
      setError((e as Error).message);
      setSending(false);
    }
  }

  return (
    <form className="panel account" method="post" onSubmit={submit}>
      <h1>{signup ? "Create your account" : "Log in"}</h1>
      {signup && <label>Your name <input name="name" required minLength={2} maxLength={80} autoComplete="name" /></label>}
      <label>Email <input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
      <label>Password
        <input name="password" type="password" required minLength={signup ? 8 : undefined} maxLength={200}
          autoComplete={signup ? "new-password" : "current-password"} aria-describedby={signup ? "password-hint" : undefined} />
        {signup && <span className="quiet" id="password-hint">At least 8 characters.</span>}
      </label>
      {error && <p className="notice" role="alert">{error}</p>}
      <button className="button" disabled={sending}>{signup ? (sending ? "Creating account…" : "Create account") : sending ? "Logging in…" : "Log in"}</button>
      <p>{signup ? "Already have an account? " : "New to Otla? "}
        <Link href={`/${signup ? "login" : "signup"}?${new URLSearchParams({ next })}`}>{signup ? "Log in" : "Create an account"}</Link>
      </p>
    </form>
  );
}
