/** Browser-side API call that throws with a message fit to show the guest. */
export async function call<T>(url: string, init?: Omit<RequestInit, "body"> & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    ...(json !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(json) }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "We can't reach the booking service right now. Please try again in a minute.");
  return body as T;
}
