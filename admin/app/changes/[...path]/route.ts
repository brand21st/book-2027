import { allowed, mayPass } from "@/lib/changes";

const base = process.env.API_URL ?? "http://127.0.0.1:4100";
const say = (status: number, error: string) => Response.json({ error }, { status });

/** Passes the owner's changes on to the API, with the header that shows they came from the owner's panel. */
async function pass(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const { method, headers } = request;
  if (!mayPass(headers, method)) return say(403, "Changes only work from the admin panel.");
  if (!allowed(method, path)) return say(404, "No such endpoint.");
  try {
    const res = await fetch(`${base}/api/admin/${path.map(encodeURIComponent).join("/")}${new URL(request.url).search}`, {
      method, cache: "no-store", signal: AbortSignal.timeout(10_000),
      headers: { "x-otla-admin": "1", ...(method !== "GET" && { "content-type": "application/json" }) },
      body: method === "GET" ? undefined : await request.text(),
    });
    return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch (error) {
    // A change that timed out may still have gone through.
    return say(503, (error as Error).name === "TimeoutError" ? "The booking API took too long. Reload the page to see whether it was saved before you try again." : "The booking API isn't answering. Nothing was changed.");
  }
}

export { pass as GET, pass as PATCH, pass as POST, pass as PUT };
