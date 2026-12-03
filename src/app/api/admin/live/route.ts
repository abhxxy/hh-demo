import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireLiveAdmin } from "@/lib/live";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireLiveAdmin();
  if (denied) return denied;
  const [reservations, events] = await Promise.all([
    prisma.liveReservation.findMany({ orderBy: { lastReceivedAt: "desc" }, take: 300, include: { checkinMessage: true } }),
    prisma.hostifyWebhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 50 }),
  ]);
  return NextResponse.json({
    reservations: reservations.map((r) => ({
      id: r.id,
      hostifyId: r.hostifyId,
      receivedAt: r.lastReceivedAt,
      event: r.lastEvent,
      guestName: r.guestName,
      propertyName: r.propertyName,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      guests: r.guests,
      channel: r.channel,
      status: r.status,
      plannedArrival: r.plannedArrival,
      message: r.checkinMessage
        ? { status: r.checkinMessage.status, reason: r.checkinMessage.reason, channel: r.checkinMessage.channel, attemptedAt: r.checkinMessage.attemptedAt, updatedAt: r.checkinMessage.updatedAt }
        : null,
    })),
    events: events.map((e) => ({ id: e.id, receivedAt: e.receivedAt, action: e.action, hostifyId: e.hostifyId, outcome: e.outcome, detail: e.detail })),
  });
}
