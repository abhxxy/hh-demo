import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireLiveAdmin } from "@/lib/live";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteParams) {
  const denied = await requireLiveAdmin();
  if (denied) return denied;
  const { id } = await params;
  const reservation = await prisma.liveReservation.findUnique({ where: { id }, include: { checkinMessage: true } });
  if (!reservation) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const [history, events] = await Promise.all([
    prisma.liveMessageStatusEvent.findMany({ where: { reservationId: id }, orderBy: { at: "desc" }, take: 100 }),
    prisma.hostifyWebhookEvent.findMany({ where: { hostifyId: reservation.hostifyId }, orderBy: { receivedAt: "desc" }, take: 50 }),
  ]);
  return NextResponse.json({
    reservation,
    history,
    events: events.map((e) => ({ id: e.id, receivedAt: e.receivedAt, action: e.action, outcome: e.outcome, detail: e.detail })),
  });
}

export async function DELETE(_req: NextRequest, { params }: RouteParams) {
  const denied = await requireLiveAdmin();
  if (denied) return denied;
  const { id } = await params;
  const reservation = await prisma.liveReservation.findUnique({ where: { id } });
  if (!reservation) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!reservation.hostifyId.startsWith("TEST-")) {
    return NextResponse.json({ error: "not_a_test_row", message: "Only test reservations can be removed." }, { status: 403 });
  }
  await prisma.liveReservation.delete({ where: { id } });
  await prisma.hostifyWebhookEvent.deleteMany({ where: { hostifyId: reservation.hostifyId } });
  return NextResponse.json({ ok: true });
}
