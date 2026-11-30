import { NextRequest, NextResponse } from "next/server";
import { ingestReservationEvent, isSnsSubscribeUrl, logWebhookEvent, webhookAuthValid } from "@/lib/live";

export const dynamic = "force-dynamic";

type Json = Record<string, unknown>;

function parse(text: string): Json | null {
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  let body = parse(raw);
  if (!body) {
    console.warn("[hostify] webhook rejected: body is not JSON");
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (body.Type === "SubscriptionConfirmation") {
    if (!isSnsSubscribeUrl(body.SubscribeURL)) {
      console.warn("[hostify] subscription confirmation ignored: SubscribeURL is not an Amazon SNS address");
      await logWebhookEvent({ action: "subscription_confirmation", outcome: "ignored", detail: "SubscribeURL not an Amazon SNS address" });
      return NextResponse.json({ ok: true });
    }
    const res = await fetch(body.SubscribeURL, { method: "GET" }).catch(() => null);
    const confirmed = Boolean(res?.ok);
    const topic = typeof body.TopicArn === "string" ? body.TopicArn.split(":").pop() || null : null;
    console.log(`[hostify] subscription confirmation ${confirmed ? "succeeded" : "FAILED"} (topic=${topic}, http=${res?.status ?? "no response"})`);
    await logWebhookEvent({ action: "subscription_confirmation", outcome: confirmed ? "confirmed" : "failed", detail: topic });
    return NextResponse.json({ ok: true });
  }

  if (body.Type === "Notification" && typeof body.Message === "string") {
    const inner = parse(body.Message);
    if (inner) body = inner;
  }

  if (!webhookAuthValid(body.auth)) {
    console.warn("[hostify] webhook rejected: auth missing or wrong");
    await logWebhookEvent({ action: typeof body.action === "string" ? body.action : "unknown", outcome: "unauthorized" });
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await ingestReservationEvent(body);
    console.log(`[hostify] ${String(body.action)} reservation=${result.hostifyId ?? "none"} outcome=${result.outcome}${result.detail ? ` (${result.detail})` : ""}`);
    return NextResponse.json({ ok: true, outcome: result.outcome });
  } catch (e) {
    console.error(`[hostify] webhook failed: ${e instanceof Error ? e.name : "error"}`);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
