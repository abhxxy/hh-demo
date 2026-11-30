"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, Icon, Logo, Pill, prettyDate, titleCase, type Tone } from "@/components/brand";

interface MessageInfo {
  status: string;
  reason: string;
  channel: string;
  attemptedAt: string | null;
  updatedAt: string;
}

interface LiveRow {
  id: string;
  hostifyId: string;
  receivedAt: string;
  event: string;
  guestName: string | null;
  propertyName: string | null;
  checkIn: string | null;
  checkOut: string | null;
  guests: number | null;
  channel: string | null;
  status: string;
  message: MessageInfo | null;
}

interface WebhookEvent {
  id: string;
  receivedAt: string;
  action: string;
  hostifyId?: string | null;
  outcome: string;
  detail: string | null;
}

interface LiveDetail {
  reservation: {
    id: string;
    hostifyId: string;
    status: string;
    statusCode: string | null;
    checkIn: string | null;
    checkOut: string | null;
    guests: number | null;
    adults: number | null;
    children: number | null;
    channel: string | null;
    plannedArrival: string | null;
    language: string | null;
    propertyName: string | null;
    listingId: string | null;
    guestName: string | null;
    guestPhone: string | null;
    guestEmail: string | null;
    confirmationCode: string | null;
    hostifyUpdatedAt: string | null;
    cancelledAt: string | null;
    lastEvent: string;
    receivedAt: string;
    lastReceivedAt: string;
    checkinMessage: MessageInfo | null;
  };
  history: Array<{ id: string; status: string; reason: string; channel: string; at: string }>;
  events: WebhookEvent[];
}

const STATUS_TONE: Record<string, Tone> = {
  not_sent: "neutral",
  queued: "blue",
  sent: "blue",
  delivered: "green",
  read: "green",
  failed: "red",
  skipped: "amber",
};

const EVENT_TONE: Record<string, Tone> = { new: "green", updated: "blue", cancelled: "red" };

const OUTCOME_TONE: Record<string, Tone> = {
  saved: "green",
  confirmed: "green",
  duplicate: "neutral",
  stale: "neutral",
  ignored: "neutral",
  unauthorized: "red",
  failed: "red",
  invalid: "red",
};

function stamp(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function day(date: string | null) {
  return date ? prettyDate(date, { day: "numeric", month: "short", year: "numeric" }) : "—";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <Pill tone={STATUS_TONE[status] || "neutral"}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {titleCase(status)}
    </Pill>
  );
}

export default function LiveDashboard() {
  const [rows, setRows] = useState<LiveRow[]>([]);
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<LiveDetail | null>(null);
  const selectedRef = useRef<string | null>(null);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/admin/live/${id}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok || selectedRef.current !== id) return;
    setDetail((await res.json()) as LiveDetail);
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/live", { cache: "no-store" }).catch(() => null);
    if (!res) {
      setError("Could not reach the server.");
      return;
    }
    if (res.status === 401) {
      window.location.assign("/admin/login");
      return;
    }
    const json = await res.json();
    if (!res.ok) {
      setError(json.message || "Could not load live reservations.");
      return;
    }
    setError("");
    setRows(json.reservations || []);
    setEvents(json.events || []);
    setLoaded(true);
    if (selectedRef.current) await loadDetail(selectedRef.current);
  }, [loadDetail]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") await load();
      if (!stopped) timer = setTimeout(tick, 10000);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function open(id: string) {
    selectedRef.current = id;
    setSelectedId(id);
    setDetail(null);
    void loadDetail(id);
  }

  function close() {
    selectedRef.current = null;
    setSelectedId(null);
    setDetail(null);
  }

  const needsAttention = rows.filter((r) => r.message && (r.message.status === "failed" || r.message.status === "skipped"));
  const visible = attentionOnly ? needsAttention : rows;
  const selectedRow = rows.find((r) => r.id === selectedId) || null;

  return (
    <div className="paper-texture min-h-screen">
      <header className="grain bg-forest text-cream">
        <div className="relative z-40 mx-auto flex w-full max-w-[1400px] items-center justify-between px-5 py-5 sm:px-10">
          <Logo tone="light" />
          <Link href="/admin" className="flex items-center gap-2 rounded-full border border-cream/20 px-5 py-2.5 text-sm font-semibold transition hover:border-brass">
            <Icon.chevronLeft className="h-4 w-4" />
            Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] px-5 pb-24 pt-10 sm:px-10">
        <div className="fade-up flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow text-clay">Hostify · real bookings</p>
            <h1 className="display mt-3 text-[clamp(40px,5vw,68px)] leading-[0.95]">
              Live <em>reservations.</em>
            </h1>
            <p className="mt-4 max-w-2xl text-muted">Every booking Hostify sends appears here within seconds. Nothing is sent to guests from this page yet. The message column shows who the assistant will be able to reach, and why not when it can&apos;t.</p>
          </div>
          <span className="flex items-center gap-2 rounded-full border border-ink/20 px-5 py-3 text-sm font-semibold">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
            Live
          </span>
        </div>

        {error && <p className="mt-6 rounded-2xl bg-[#f3d5cb] px-5 py-4 text-sm font-medium text-[#8a2f16]">{error}</p>}

        <div className="mt-8 flex flex-wrap gap-2">
          <button
            onClick={() => setAttentionOnly(false)}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${!attentionOnly ? "bg-forest text-cream" : "border border-line bg-cream hover:border-ink"}`}
          >
            All reservations <span className="ml-1.5 tabular-nums opacity-60">{rows.length}</span>
          </button>
          <button
            onClick={() => setAttentionOnly(true)}
            className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition ${attentionOnly ? "bg-clay text-cream" : "border border-line bg-cream hover:border-ink"}`}
          >
            <Icon.alert className="h-4 w-4" />
            Needs attention <span className="tabular-nums opacity-70">{needsAttention.length}</span>
          </button>
        </div>

        <div className="mt-5 overflow-hidden rounded-[28px] border border-line bg-cream">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-sm">
              <thead>
                <tr className="eyebrow border-b border-hairline bg-surface/50 text-left text-[10px] text-muted">
                  <th className="px-6 py-3.5 font-normal">Received</th>
                  <th className="px-3 py-3.5 font-normal">Event</th>
                  <th className="px-3 py-3.5 font-normal">Guest</th>
                  <th className="px-3 py-3.5 font-normal">Property</th>
                  <th className="px-3 py-3.5 font-normal">Check-in</th>
                  <th className="px-3 py-3.5 font-normal">Check-out</th>
                  <th className="px-3 py-3.5 text-right font-normal">Guests</th>
                  <th className="px-3 py-3.5 font-normal">Channel</th>
                  <th className="px-3 py-3.5 font-normal">Booking</th>
                  <th className="px-3 py-3.5 font-normal">Check-in message</th>
                  <th className="px-6 py-3.5 font-normal">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {visible.map((r) => (
                  <tr key={r.id} onClick={() => open(r.id)} className="cursor-pointer transition hover:bg-surface/60">
                    <td className="whitespace-nowrap px-6 py-4 tabular-nums text-muted">{stamp(r.receivedAt)}</td>
                    <td className="px-3 py-4">
                      <Pill tone={EVENT_TONE[r.event] || "neutral"}>{titleCase(r.event)}</Pill>
                    </td>
                    <td className="px-3 py-4">
                      <span className="display text-xl leading-none">{r.guestName || "Unknown guest"}</span>
                    </td>
                    <td className="px-3 py-4">{r.propertyName || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-4 font-semibold">{day(r.checkIn)}</td>
                    <td className="whitespace-nowrap px-3 py-4">{day(r.checkOut)}</td>
                    <td className="px-3 py-4 text-right tabular-nums">{r.guests ?? "—"}</td>
                    <td className="px-3 py-4">{r.channel || "—"}</td>
                    <td className="px-3 py-4 text-muted">{titleCase(r.status)}</td>
                    <td className="px-3 py-4">{r.message ? <StatusBadge status={r.message.status} /> : "—"}</td>
                    <td className="max-w-[260px] px-6 py-4 text-muted">{r.message?.reason || "—"}</td>
                  </tr>
                ))}
                {loaded && visible.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-6 py-16 text-center text-muted">
                      {attentionOnly ? "Nothing needs attention. Every guest can be reached." : "No live reservations yet. They appear here as soon as Hostify sends one."}
                    </td>
                  </tr>
                )}
                {!loaded && !error && (
                  <tr>
                    <td colSpan={11} className="px-6 py-6">
                      <div className="skeleton h-10 rounded-xl" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <h2 className="display mt-14 text-3xl">Webhook log</h2>
        <p className="mt-1 text-sm text-muted">The last 50 events received from Hostify.</p>
        <div className="mt-5 overflow-hidden rounded-[28px] border border-line bg-cream">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="eyebrow border-b border-hairline bg-surface/50 text-left text-[10px] text-muted">
                  <th className="px-6 py-3.5 font-normal">Received</th>
                  <th className="px-3 py-3.5 font-normal">Action</th>
                  <th className="px-3 py-3.5 font-normal">Reservation</th>
                  <th className="px-3 py-3.5 font-normal">Outcome</th>
                  <th className="px-6 py-3.5 font-normal">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap px-6 py-3 tabular-nums text-muted">{stamp(e.receivedAt)}</td>
                    <td className="px-3 py-3 font-mono text-[12px]">{e.action}</td>
                    <td className="px-3 py-3 font-mono text-[12px] text-muted">{e.hostifyId || "—"}</td>
                    <td className="px-3 py-3">
                      <Pill tone={OUTCOME_TONE[e.outcome] || "neutral"}>{titleCase(e.outcome)}</Pill>
                    </td>
                    <td className="px-6 py-3 text-muted">{e.detail || "—"}</td>
                  </tr>
                ))}
                {loaded && events.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-muted">
                      No webhook events received yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {selectedId && (
        <div className="fixed inset-0 z-50">
          <button aria-label="Close" onClick={close} className="absolute inset-0 bg-forest/60 backdrop-blur-sm" />
          <aside className="slide-in paper-texture absolute inset-y-0 right-0 flex w-full max-w-[540px] flex-col shadow-float">
            <div className="grain bg-forest px-6 py-6 text-cream">
              <div className="relative z-40 flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <Avatar name={selectedRow?.guestName || "Guest"} size="lg" />
                  <div className="min-w-0">
                    <p className="eyebrow text-brass">{selectedRow?.propertyName || "Live reservation"}</p>
                    <p className="display mt-1 truncate text-4xl leading-none">{selectedRow?.guestName || "Unknown guest"}</p>
                  </div>
                </div>
                <button onClick={close} aria-label="Close" className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                  <Icon.close className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
              {!detail ? (
                <div className="space-y-4">
                  <div className="skeleton h-24 rounded-2xl" />
                  <div className="skeleton h-40 rounded-2xl" />
                </div>
              ) : (
                <>
                  <section>
                    <h3 className="eyebrow text-clay">Check-in message</h3>
                    <div className="mt-3 rounded-3xl border border-line bg-cream p-5">
                      {detail.reservation.checkinMessage ? (
                        <>
                          <div className="flex items-center justify-between gap-3">
                            <StatusBadge status={detail.reservation.checkinMessage.status} />
                            <span className="eyebrow text-[10px] text-muted">via {detail.reservation.checkinMessage.channel}</span>
                          </div>
                          <p className="mt-3 text-[15px] font-semibold">{detail.reservation.checkinMessage.reason}</p>
                          <p className="mt-1 text-xs text-muted">
                            {detail.reservation.checkinMessage.attemptedAt ? `Attempted ${stamp(detail.reservation.checkinMessage.attemptedAt)}` : "No send attempted"} · updated {stamp(detail.reservation.checkinMessage.updatedAt)}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-muted">No message record yet.</p>
                      )}
                    </div>
                  </section>

                  <section>
                    <h3 className="eyebrow text-clay">Booking</h3>
                    <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-3xl border border-line bg-cream">
                      <div className="p-5">
                        <p className="eyebrow text-[10px] text-muted">Check-in</p>
                        <p className="display mt-1.5 text-2xl leading-none">{day(detail.reservation.checkIn)}</p>
                      </div>
                      <div className="border-l border-dashed border-line p-5">
                        <p className="eyebrow text-[10px] text-muted">Check-out</p>
                        <p className="display mt-1.5 text-2xl leading-none">{day(detail.reservation.checkOut)}</p>
                      </div>
                    </div>
                    <dl className="mt-5 space-y-3 text-sm">
                      {[
                        ["Booking status", titleCase(detail.reservation.status)],
                        ["Channel", detail.reservation.channel || "—"],
                        ["Guests", detail.reservation.guests === null ? "—" : `${detail.reservation.guests}${detail.reservation.adults !== null ? ` (${detail.reservation.adults} adults, ${detail.reservation.children ?? 0} children)` : ""}`],
                        ["Planned arrival", detail.reservation.plannedArrival || "Not given"],
                        ["Language", detail.reservation.language ? detail.reservation.language.toUpperCase() : "—"],
                        ["Phone", detail.reservation.guestPhone || "Not provided"],
                        ["Email", detail.reservation.guestEmail || "Not provided"],
                        ["Confirmation code", detail.reservation.confirmationCode || "—"],
                        ["Hostify reservation", detail.reservation.hostifyId],
                        ["Updated in Hostify", detail.reservation.hostifyUpdatedAt || "—"],
                        ["Cancelled at", detail.reservation.cancelledAt || "—"],
                        ["First received", stamp(detail.reservation.receivedAt)],
                      ].map(([label, value]) => (
                        <div key={label} className="flex justify-between gap-4">
                          <dt className="text-muted">{label}</dt>
                          <dd className="min-w-0 truncate text-right font-semibold">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>

                  <section>
                    <h3 className="eyebrow text-clay">Message status history</h3>
                    <ol className="mt-4">
                      {detail.history.map((h, i) => (
                        <li key={h.id} className="relative flex gap-4 pb-5 last:pb-0">
                          {i < detail.history.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-line" />}
                          <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full bg-brand" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={h.status} />
                              <span className="eyebrow text-[9px] text-muted">
                                {h.channel} · {stamp(h.at)}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm">{h.reason}</p>
                          </div>
                        </li>
                      ))}
                      {detail.history.length === 0 && <li className="text-sm text-muted">No status changes yet.</li>}
                    </ol>
                  </section>

                  <section>
                    <h3 className="eyebrow text-clay">Webhook events for this booking</h3>
                    <ul className="mt-3 divide-y divide-hairline rounded-3xl border border-line bg-cream">
                      {detail.events.map((e) => (
                        <li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                          <span>
                            <span className="font-mono text-[12px]">{e.action}</span>
                            <span className="eyebrow mt-0.5 block text-[9px] text-muted">{stamp(e.receivedAt)}</span>
                          </span>
                          <Pill tone={OUTCOME_TONE[e.outcome] || "neutral"}>{titleCase(e.outcome)}</Pill>
                        </li>
                      ))}
                    </ul>
                  </section>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
