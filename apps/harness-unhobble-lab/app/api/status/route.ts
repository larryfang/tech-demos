import { isLiveAvailable } from "@/lib/live";
import type { StatusResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const liveAvailable = isLiveAvailable();
  const payload: StatusResponse = {
    liveAvailable,
    mode: liveAvailable ? "live-ready" : "offline",
  };
  return Response.json(payload);
}
