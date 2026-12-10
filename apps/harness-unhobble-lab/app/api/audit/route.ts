import { requestAiFindings } from "@/lib/ai";
import { isLiveAvailable } from "@/lib/live";
import type { AiAuditResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_SOURCE = 80_000;

export async function POST(request: Request) {
  const liveAvailable = isLiveAvailable();
  if (!liveAvailable) {
    const payload: AiAuditResponse = {
      ok: false,
      liveAvailable: false,
      error: "ANTHROPIC_API_KEY is not set. The local rules engine still runs offline.",
    };
    return Response.json(payload, { status: 501 });
  }

  try {
    const body = (await request.json()) as { source?: unknown };
    const source = typeof body.source === "string" ? body.source : "";
    if (!source.trim()) {
      const payload: AiAuditResponse = {
        ok: false,
        liveAvailable: true,
        error: "Paste a prompt, tool list, or harness config first.",
      };
      return Response.json(payload, { status: 400 });
    }
    if (source.length > MAX_SOURCE) {
      const payload: AiAuditResponse = {
        ok: false,
        liveAvailable: true,
        error: `Source is over ${MAX_SOURCE} characters.`,
      };
      return Response.json(payload, { status: 413 });
    }
    const findings = await requestAiFindings(source);
    const payload: AiAuditResponse = { ok: true, liveAvailable: true, findings };
    return Response.json(payload);
  } catch (error) {
    const payload: AiAuditResponse = {
      ok: false,
      liveAvailable: true,
      error: error instanceof Error ? error.message : "Claude audit failed",
    };
    return Response.json(payload, { status: 502 });
  }
}
