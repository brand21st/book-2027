import type { Clash } from "../../api/src/types.ts";

/** Whether a page was asked for by this computer's own name. A website that points its name here gets nothing. */
export const onThisComputer = (host: string | null) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? "");

/** Whether a request to change something really comes from this panel, open on this computer. */
export function mayPass(headers: Headers, method: string) {
  const host = headers.get("host") ?? "";
  if (!onThisComputer(host)) return false;
  return method === "GET" || (headers.get("origin") === `http://${host}` && (headers.get("content-type") ?? "").startsWith("application/json"));
}

const ROUTES = [/^POST (blocks|holds)$/, /^GET clashes$/, /^(GET|PATCH) entries\/[\w-]+$/, /^POST entries\/[\w-]+\/(release|confirm)$/, /^(GET|PUT) stays\/[a-z0-9-]+\/rooms$/,
  /^POST guests\/[\w-]+\/discounts$/, /^POST discounts\/[\w-]+\/remove$/, /^PUT loyalty$/];
export const allowed = (method: string, path: string[]) => ROUTES.some((route) => route.test(`${method} ${path.join("/")}`));

export type Sent<T> = { ok: true; data: T } | { ok: false; error: string; clashes?: Clash[]; latest?: T };

/** Asks the panel's own server, which passes it on to the API. */
export async function send<T>(method: "GET" | "POST" | "PATCH" | "PUT", path: string, body?: object): Promise<Sent<T>> {
  try {
    const res = await fetch(`/changes/${path}`, { method, cache: "no-store", ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
    const answer = await res.json();
    return res.ok ? { ok: true, data: answer } : { ok: false, ...answer };
  } catch {
    return { ok: false, error: "The admin panel isn't answering. Nothing was changed." };
  }
}
