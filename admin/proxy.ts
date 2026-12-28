import type { NextRequest } from "next/server";
import { onThisComputer } from "@/lib/changes";

/** There's no login yet, so every page is only for this computer. */
export function proxy(request: NextRequest) {
  if (!onThisComputer(request.headers.get("host"))) return new Response("The admin panel only opens at http://127.0.0.1:3200 on this computer.", { status: 403 });
}
