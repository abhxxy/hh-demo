import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { ADMIN_COOKIE, isAdminSession } from "./auth";
import { isAdminConfigured } from "./config";

export const LIVE_SOURCE = "hostify_live";

export const MESSAGE_STATUSES = ["not_sent", "queued", "sent", "delivered", "read", "failed", "skipped"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
export type MessageChannel = "whatsapp" | "sms" | "email";

const AUTOMATIC_STATUSES: MessageStatus[] = ["not_sent", "skipped"];

type Json = Record<string, unknown>;

function asObject(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
}

function asText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text ? text.slice(0, 300) : null;
}

function asInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && value !== null && value !== "" ? Math.trunc(n) : null;
}

function asDate(value: unknown): string | null {
  const text = asText(value);
  if (!text) return null;
  const match = text.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

export function normaliseLivePhone(raw: unknown): { phone: string | null; valid: boolean } {
  const text = asText(raw);
  if (!text) return { phone: null, valid: false };
  let cleaned = text.replace(/[\s().\-/]/g, "");
  if (cleaned.startsWith("00")) cleaned = `+${cleaned.slice(2)}`;
  if (/^[1-9]\d{9,14}$/.test(cleaned)) cleaned = `+${cleaned}`;
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) return { phone: cleaned, valid: true };
  return { phone: text, valid: false };
}

export function isCancelled(status: string | null, cancelledAt: string | null): boolean {
  return Boolean(cancelledAt) || /cancel/i.test(status || "");
}

function todayIn(timezone: string | null): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "Europe/Brussels" }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
  }
}

export function decideMessageStatus(r: {
  status: string | null;
  cancelledAt: string | null;
  guestPhone: string | null;
  phoneValid: boolean;
  checkIn: string | null;
  timezone: string | null;
}): { status: MessageStatus; reason: string } {
  if (isCancelled(r.status, r.cancelledAt)) return { status: "skipped", reason: "Booking cancelled" };
  if (!r.guestPhone) return { status: "skipped", reason: "No phone number on booking" };
  if (!r.phoneValid) return { status: "skipped", reason: "Phone number invalid" };
  if (r.checkIn && r.checkIn < todayIn(r.timezone)) return { status: "skipped", reason: "Check-in date already passed" };
  return { status: "not_sent", reason: "Outbound messaging not enabled yet" };
}

export function webhookAuthValid(auth: unknown): boolean {
  const secret = process.env.HOSTIFY_WEBHOOK_AUTH;
  if (!secret) return false;
  const candidates = Array.isArray(auth) ? auth : [auth];
  const expected = Buffer.from(secret);
  let ok = false;
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const given = Buffer.from(candidate);
    if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) ok = true;
  }
  return ok;
}

export function isSnsSubscribeUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/.test(parsed.hostname);
  } catch {
    return false;
  }
}

export async function logWebhookEvent(data: { action: string; hostifyId?: string | null; hostifyUpdatedAt?: string | null; outcome: string; detail?: string | null; dedupeKey?: string | null }) {
  await prisma.hostifyWebhookEvent.create({
    data: {
      action: data.action.slice(0, 60),
      hostifyId: data.hostifyId ?? null,
      hostifyUpdatedAt: data.hostifyUpdatedAt ?? null,
      outcome: data.outcome,
      detail: data.detail ? data.detail.slice(0, 200) : null,
      dedupeKey: data.dedupeKey ?? null,
    },
  });
}

export async function setCheckinMessageStatus(
  reservationId: string,
  next: { status: MessageStatus; reason: string; channel?: MessageChannel; attempted?: boolean },
): Promise<boolean> {
  const current = await prisma.liveCheckinMessage.findUnique({ where: { reservationId } });
  const channel = next.channel ?? ((current?.channel as MessageChannel | undefined) || "whatsapp");
  if (current && current.status === next.status && current.reason === next.reason && current.channel === channel) return false;
  const now = new Date();
  await prisma.liveCheckinMessage.upsert({
    where: { reservationId },
    update: { status: next.status, reason: next.reason, channel, updatedAt: now, ...(next.attempted ? { attemptedAt: now } : {}) },
    create: { reservationId, status: next.status, reason: next.reason, channel, updatedAt: now, attemptedAt: next.attempted ? now : null },
  });
  await prisma.liveMessageStatusEvent.create({ data: { reservationId, status: next.status, reason: next.reason, channel, at: now } });
  return true;
}

export type IngestResult = { outcome: "saved" | "duplicate" | "stale" | "ignored" | "invalid"; hostifyId: string | null; detail?: string };

export async function ingestReservationEvent(payload: Json): Promise<IngestResult> {
  const action = asText(payload.action) || "unknown";
  const data = asObject(payload.data);
  const reservation = asObject(data.reservation);
  const guest = asObject(data.guest);
  const listing = asObject(data.listing);
  const hostifyId = asText(reservation.id) || asText(payload.reservation_id);

  if (action !== "new_reservation" && action !== "update_reservation") {
    await logWebhookEvent({ action, hostifyId, outcome: "ignored", detail: "Unsupported action" });
    return { outcome: "ignored", hostifyId };
  }
  if (!hostifyId) {
    await logWebhookEvent({ action, outcome: "invalid", detail: "Missing reservation id" });
    return { outcome: "invalid", hostifyId: null, detail: "Missing reservation id" };
  }

  const hostifyUpdatedAt = asText(reservation.updated_at);
  const dedupeKey = `${hostifyId}:${hostifyUpdatedAt || "none"}`;
  const seen = await prisma.hostifyWebhookEvent.findUnique({ where: { dedupeKey } });
  if (seen) {
    await logWebhookEvent({ action, hostifyId, hostifyUpdatedAt, outcome: "duplicate", detail: "Already saved" });
    return { outcome: "duplicate", hostifyId };
  }

  const existing = await prisma.liveReservation.findUnique({ where: { hostifyId } });
  if (existing?.hostifyUpdatedAt && hostifyUpdatedAt && hostifyUpdatedAt < existing.hostifyUpdatedAt) {
    await logWebhookEvent({ action, hostifyId, hostifyUpdatedAt, outcome: "stale", detail: "Older than the saved version", dedupeKey });
    return { outcome: "stale", hostifyId };
  }

  const status = asText(reservation.status) || "unknown";
  const cancelledAt = asText(reservation.cancelled_at);
  const phones = Array.isArray(guest.phones) ? guest.phones : [];
  const rawPhone = asText(guest.phone) || asText(phones.find((p) => asText(p)));
  const phone = normaliseLivePhone(rawPhone);
  const cancelled = isCancelled(status, cancelledAt);
  const lastEvent = cancelled ? "cancelled" : existing ? "updated" : "new";
  const now = new Date();

  const fields = {
    status,
    statusCode: asText(reservation.status_code),
    checkIn: asDate(reservation.checkIn),
    checkOut: asDate(reservation.checkOut),
    guests: asInt(reservation.guests),
    adults: asInt(reservation.adults),
    children: asInt(reservation.children),
    channel: asText(reservation.source),
    plannedArrival: asText(reservation.planned_arrival),
    language: asText(reservation.language_code),
    propertyName: asText(listing.nickname) || asText(listing.name),
    listingId: asText(listing.id) || asText(reservation.listing_id),
    timezone: asText(listing.timezone),
    guestName: asText(guest.name),
    guestPhone: phone.phone,
    guestEmail: asText(guest.email),
    confirmationCode: asText(reservation.confirmation_code),
    hostifyUpdatedAt,
    cancelledAt,
    lastEvent,
    lastReceivedAt: now,
  };

  const saved = await prisma.liveReservation.upsert({
    where: { hostifyId },
    update: fields,
    create: { hostifyId, source: LIVE_SOURCE, receivedAt: now, ...fields },
  });

  const message = await prisma.liveCheckinMessage.findUnique({ where: { reservationId: saved.id } });
  if (!message || AUTOMATIC_STATUSES.includes(message.status as MessageStatus)) {
    const decided = decideMessageStatus({ status, cancelledAt, guestPhone: phone.phone, phoneValid: phone.valid, checkIn: fields.checkIn, timezone: fields.timezone });
    await setCheckinMessageStatus(saved.id, decided);
  }

  await logWebhookEvent({ action, hostifyId, hostifyUpdatedAt, outcome: "saved", detail: lastEvent, dedupeKey });
  return { outcome: "saved", hostifyId, detail: lastEvent };
}

export async function requireLiveAdmin(): Promise<NextResponse | null> {
  if (!isAdminConfigured()) {
    return NextResponse.json({ error: "password_required", message: "Set ADMIN_PASSWORD to view live reservations." }, { status: 503 });
  }
  const store = await cookies();
  if (!isAdminSession(store.get(ADMIN_COOKIE)?.value)) {
    return NextResponse.json({ error: "unauthorized", message: "Please log in to view live reservations." }, { status: 401 });
  }
  return null;
}
