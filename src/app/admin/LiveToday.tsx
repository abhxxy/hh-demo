"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon, Pill, initialsOf, prettyDate } from "@/components/brand";
import { CountUp } from "@/components/motion";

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
  plannedArrival: string | null;
}

type Stay = LiveRow & { checkIn: string; checkOut: string; cancelled: boolean };

const short = { day: "numeric", month: "short" } as const;

function dayNumber(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

function stayState(s: Stay, today: string) {
  if (s.cancelled)
    return {
      label: "Cancelled",
      tone: "red" as const,
      bar: "bg-[repeating-linear-gradient(135deg,#cfc7b6_0_6px,#e5decf_6px_12px)] text-muted",
    };
  if (s.checkIn === today)
    return {
      label: "Arriving today",
      tone: "amber" as const,
      bar: "bg-[#f3e2bf] text-[#6b4a12] ring-1 ring-[#d9b56a]",
    };
  if (s.checkOut === today)
    return {
      label: "Leaving today",
      tone: "blue" as const,
      bar: "bg-forest text-cream ring-1 ring-brass/60",
    };
  if (s.checkIn < today && s.checkOut > today)
    return {
      label: "In house",
      tone: "dark" as const,
      bar: "bg-forest text-cream ring-1 ring-brass/60",
    };
  if (s.checkIn > today)
    return {
      label: "Upcoming",
      tone: "green" as const,
      bar: "bg-brand text-cream",
    };
  return {
    label: "Completed",
    tone: "neutral" as const,
    bar: "bg-surface text-muted",
  };
}

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-[28px] border border-line bg-cream ${className}`}>
      {children}
    </div>
  );
}

function StayLine({
  s,
  today,
  showDates = true,
}: {
  s: Stay;
  today: string;
  showDates?: boolean;
}) {
  const state = stayState(s, today);
  return (
    <li className="flex items-center gap-4 border-t border-hairline px-6 py-4 first:border-t-0">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-[13px] font-bold text-forest">
        {initialsOf(s.guestName || "Guest")}
      </span>
      <span className="min-w-0 flex-1">
        <span className="display block truncate text-2xl leading-tight">
          {s.guestName || "Guest"}
        </span>
        <span className="mt-0.5 block truncate text-sm text-muted">
          {s.propertyName || "Unknown home"}
          {showDates &&
            ` · ${prettyDate(s.checkIn, short)} – ${prettyDate(s.checkOut, short)}`}
          {s.guests
            ? ` · ${s.guests} ${s.guests === 1 ? "guest" : "guests"}`
            : ""}
          {s.plannedArrival ? ` · arriving ${s.plannedArrival}` : ""}
        </span>
      </span>
      <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
        {s.channel && <Pill tone="neutral">{s.channel}</Pill>}
        <Pill tone={state.tone}>{state.label}</Pill>
      </span>
    </li>
  );
}

function DayList({
  title,
  tone,
  stays,
}: {
  title: string;
  tone: string;
  stays: Stay[];
}) {
  return (
    <div className="min-w-0">
      <p className={`eyebrow text-[10px] ${tone}`}>
        {title} · {stays.length}
      </p>
      {stays.length === 0 && (
        <p className="mt-1.5 text-sm text-muted">Nobody</p>
      )}
      <ul className="mt-1.5 space-y-1.5">
        {stays.map((s) => (
          <li key={s.id} className="truncate text-[15px]">
            <span className="font-semibold">{s.guestName || "Guest"}</span>
            <span className="text-muted">
              {" "}
              · {s.propertyName || "Unknown home"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LiveToday({ now }: { now: number | null }) {
  const [rows, setRows] = useState<LiveRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const res = await fetch("/api/admin/live", { cache: "no-store" });
          const json = await res.json();
          if (!stopped) {
            setFailed(!res.ok);
            if (res.ok) setRows(json.reservations || []);
            setLoaded(true);
          }
        } catch {
          if (!stopped) setFailed(true);
        }
      }
      if (!stopped) timer = setTimeout(tick, 15000);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const today = useMemo(
    () =>
      now === null
        ? null
        : new Intl.DateTimeFormat("en-CA", {
            timeZone: "Europe/Brussels",
          }).format(new Date(now)),
    [now],
  );

  const view = useMemo(() => {
    if (!today) return null;
    const stays: Stay[] = rows
      .filter((r): r is LiveRow & { checkIn: string; checkOut: string } =>
        Boolean(r.checkIn && r.checkOut),
      )
      .map((r) => ({
        ...r,
        cancelled: r.event === "cancelled" || /cancel/i.test(r.status),
      }));
    const live = stays.filter((s) => !s.cancelled);
    const todayN = dayNumber(today);
    const weekEnd = todayN + 7;
    const byCheckIn = (a: Stay, b: Stay) => a.checkIn.localeCompare(b.checkIn);
    const arriving = live.filter((s) => s.checkIn === today);
    const leaving = live.filter((s) => s.checkOut === today);
    const inHouse = live.filter(
      (s) => s.checkIn <= today && s.checkOut > today,
    );
    const upcoming = live
      .filter((s) => s.checkIn > today && dayNumber(s.checkIn) <= weekEnd)
      .sort(byCheckIn);
    const dayAgo = (now as number) - 86400000;
    const fresh = rows.filter(
      (r) => new Date(r.receivedAt).getTime() >= dayAgo,
    );
    const channels = new Map<string, number>();
    for (const s of live)
      channels.set(
        s.channel || "Other",
        (channels.get(s.channel || "Other") || 0) + 1,
      );
    return {
      stays,
      live,
      arriving,
      leaving,
      inHouse,
      upcoming,
      fresh,
      cancelled: stays.length - live.length,
      guestsTonight: inHouse.reduce((sum, s) => sum + (s.guests || 0), 0),
      channels: [...channels.entries()].sort((a, b) => b[1] - a[1]),
      latest: [...rows]
        .sort(
          (a, b) =>
            new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime(),
        )
        .slice(0, 8),
    };
  }, [rows, today, now]);

  if (!today || !view || !loaded)
    return <div className="skeleton mt-8 h-[420px] rounded-[28px]" />;

  if (failed && rows.length === 0) {
    return (
      <Panel className="mt-8 p-10 text-center">
        <p className="display text-3xl">
          Live bookings are unavailable right now.
        </p>
        <p className="mt-2 text-muted">
          The page will retry on its own in a few seconds.
        </p>
      </Panel>
    );
  }

  const todayN = dayNumber(today);
  const week = Array.from({ length: 6 }, (_, i) => {
    const date = new Date((todayN + i + 1) * 86400000)
      .toISOString()
      .slice(0, 10);
    return {
      date,
      arriving: view.live.filter((s) => s.checkIn === date),
      leaving: view.live.filter((s) => s.checkOut === date),
    };
  });
  const maxChannel = Math.max(1, ...view.channels.map((c) => c[1]));

  const tiles = [
    { label: "Arriving today", value: view.arriving.length, hint: "check-ins" },
    { label: "Leaving today", value: view.leaving.length, hint: "check-outs" },
    {
      label: "In house tonight",
      value: view.inHouse.length,
      hint: `${view.guestsTonight} ${view.guestsTonight === 1 ? "guest" : "guests"} sleeping over`,
    },
    {
      label: "Next 7 days",
      value: view.upcoming.length,
      hint: "arrivals to come",
    },
  ];

  return (
    <div>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        {view.arriving.length} arriving and {view.leaving.length} leaving today,{" "}
        {view.inHouse.length} {view.inHouse.length === 1 ? "home" : "homes"}{" "}
        occupied tonight, {view.fresh.length} booking{" "}
        {view.fresh.length === 1 ? "update" : "updates"} in the last 24 hours.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {tiles.map((t, i) => (
          <div
            key={t.label}
            className={`rounded-[28px] p-6 ${i === 0 ? "grain relative overflow-hidden bg-forest text-cream" : "border border-line bg-cream"}`}
          >
            <div className="relative z-40">
              <p className={`eyebrow ${i === 0 ? "text-brass" : "text-clay"}`}>
                {t.label}
              </p>
              <p className="display mt-3 text-6xl leading-none">
                <CountUp value={t.value} />
              </p>
              <p
                className={`mt-2 text-sm ${i === 0 ? "text-cream/60" : "text-muted"}`}
              >
                {t.hint}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between px-6 pb-2 pt-6">
            <h2 className="display text-3xl">Arriving today</h2>
            <p className="eyebrow text-muted">{view.arriving.length} total</p>
          </div>
          <ul>
            {view.arriving.map((s) => (
              <StayLine key={s.id} s={s} today={today} showDates={false} />
            ))}
            {view.arriving.length === 0 && (
              <li className="px-6 py-10 text-center text-muted">
                Nobody is arriving today.
              </li>
            )}
          </ul>
        </Panel>
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between px-6 pb-2 pt-6">
            <h2 className="display text-3xl">Leaving today</h2>
            <p className="eyebrow text-muted">{view.leaving.length} total</p>
          </div>
          <ul>
            {view.leaving.map((s) => (
              <StayLine key={s.id} s={s} today={today} showDates={false} />
            ))}
            {view.leaving.length === 0 && (
              <li className="px-6 py-10 text-center text-muted">
                Nobody is leaving today.
              </li>
            )}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between px-6 pb-4 pt-6">
            <div>
              <h2 className="display text-3xl">The week ahead</h2>
              <p className="mt-1 text-sm text-muted">
                Who arrives and who leaves, day by day.
              </p>
            </div>
            <a
              href="/admin/live"
              className="flex items-center gap-2 text-sm font-semibold text-brand hover:underline"
            >
              All reservations
              <Icon.arrowRight className="h-4 w-4" />
            </a>
          </div>
          <ul>
            {week.map((d, i) => (
              <li
                key={d.date}
                className="grid gap-4 border-t border-hairline px-6 py-5 sm:grid-cols-[130px_minmax(0,1fr)_minmax(0,1fr)]"
              >
                <div>
                  <p className="display text-2xl leading-tight">
                    {i === 0
                      ? "Tomorrow"
                      : prettyDate(d.date, { weekday: "long" })}
                  </p>
                  <p className="eyebrow mt-1 text-[10px] text-muted">
                    {prettyDate(d.date, short)}
                  </p>
                </div>
                {d.arriving.length === 0 && d.leaving.length === 0 ? (
                  <p className="self-center text-sm text-muted sm:col-span-2">
                    Nothing planned.
                  </p>
                ) : (
                  <>
                    <DayList
                      title="Arriving"
                      tone="text-brand"
                      stays={d.arriving}
                    />
                    <DayList
                      title="Leaving"
                      tone="text-clay"
                      stays={d.leaving}
                    />
                  </>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <div className="grid content-start gap-6">
          <Panel className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="display text-3xl">Latest bookings</h2>
              <span className="flex items-center gap-2 text-[11px] font-semibold text-brand">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                Live
              </span>
            </div>
            <ol className="mt-5">
              {view.latest.map((r, i) => (
                <li key={r.id} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {i < view.latest.length - 1 && (
                    <span className="absolute left-[5px] top-4 h-full w-px bg-line" />
                  )}
                  <span
                    className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${r.event === "cancelled" ? "bg-clay" : r.event === "new" ? "bg-brand" : "bg-brass"}`}
                  />
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-[13px] leading-snug">
                      {r.event === "cancelled"
                        ? "Cancelled"
                        : r.event === "new"
                          ? "New booking"
                          : "Booking updated"}
                      : {r.guestName || "Guest"}
                      {r.propertyName ? ` at ${r.propertyName}` : ""}
                    </p>
                    <p className="eyebrow mt-1 text-[9px] text-muted">
                      {r.checkIn ? `${prettyDate(r.checkIn, short)} · ` : ""}
                      {new Date(r.receivedAt).toLocaleString("en-GB", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </li>
              ))}
              {view.latest.length === 0 && (
                <li className="text-sm text-muted">
                  New bookings appear here the moment they are made.
                </li>
              )}
            </ol>
          </Panel>

          <Panel className="p-6">
            <p className="eyebrow text-clay">Where bookings come from</p>
            <div className="mt-5 space-y-3.5">
              {view.channels.map(([name, count], i) => (
                <div key={name}>
                  <div className="flex justify-between text-[13px]">
                    <span className="font-semibold">{name}</span>
                    <span className="tabular-nums text-muted">{count}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
                    <div
                      className="grow-x h-full rounded-full bg-gradient-to-r from-brand to-[#3d7a62]"
                      style={{
                        width: `${Math.max(4, (count / maxChannel) * 100)}%`,
                        ["--delay" as string]: `${i * 120}ms`,
                      }}
                    />
                  </div>
                </div>
              ))}
              {view.channels.length === 0 && (
                <p className="text-sm text-muted">No bookings received yet.</p>
              )}
            </div>
            {view.cancelled > 0 && (
              <p className="mt-5 border-t border-hairline pt-4 text-sm text-muted">
                {view.cancelled} cancelled{" "}
                {view.cancelled === 1 ? "booking" : "bookings"} not counted
                above.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
