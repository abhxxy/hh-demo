"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar, Icon, Logo, Pill, eur, extraLabel, prettyDate, propertyPhoto, titleCase } from "@/components/brand";
import { CountUp, useNow } from "@/components/motion";
import InboxPanel from "./InboxPanel";
import LiveToday from "./LiveToday";

type Tab = "today" | "inbox" | "tasks" | "pricing" | "reports" | "demo";
type IconType = (typeof Icon)[keyof typeof Icon];

interface StatusData {
  config: { twilio: boolean; mollie: boolean; llm: boolean; llmProvider: string; llmModel: string; admin: boolean; hostify: boolean; hostifyMode: string };
  counts: { reservations: number; conversations: number; pendingTasks: number; failedMessages: number };
  warnings: Array<{ id: string; text: string; at: string; guest?: string; property?: string }>;
}

interface ReservationRow {
  id: string;
  guestName: string;
  guests: number;
  property: string;
  bedrooms: number;
  checkinDate: string;
  checkoutDate: string;
  checkinTime: string;
  checkoutTime: string;
  channel: string;
  status: string;
  registered: boolean;
  arrived: boolean;
  needsFollowUp: boolean;
  followupSent: boolean;
  accessReleaseTime: string | null;
  guestPhone: string | null;
  guestEmail: string | null;
  idPhotoPath: string | null;
  portalToken: string;
  extras: Array<{ type: string; amount: number; details: unknown; status: string }>;
  payments: Array<{ id: string; kind: string; extraType: string | null; amount: number; status: string }>;
  activeHolds: Array<{ id: string; extraType: string; slot: string; amount: number; expiresAt: string }>;
  tasks: Array<{ id: string; date: string; readyBy: string; status: string }>;
}

interface Detail {
  reservation: Omit<ReservationRow, "extras" | "payments" | "activeHolds" | "tasks">;
  timeline: Array<{ id: string; kind: string; text: string; at: string }>;
  payments: Array<{ id: string; kind: string; extraType: string | null; amount: number; status: string; createdAt: string }>;
  extras: Array<{ id: string; type: string; amount: number; status: string }>;
  holds: Array<{ id: string; extraType: string; slot: string; amount: number; status: string; expiresAt: string }>;
  chatMessages: Array<{ id: string; role: string; text: string; createdAt: string }>;
  tasks: Array<{ id: string; date: string; readyBy: string; status: string }>;
}

interface TaskRow {
  id: string;
  property?: { name: string };
  date: string;
  readyBy: string;
  status: string;
  history?: Array<{ at: string; text: string }>;
}

interface PricingRowData {
  id: string;
  key: string;
  scope: string;
  value: Record<string, unknown>;
}

interface ReportRow {
  extraType: string;
  propertyType: string;
  slot: string;
  shown: number;
  purchased: number;
  revenue: number;
}

const TABS: Array<{ id: Tab; label: string; icon: IconType }> = [
  { id: "today", label: "Today", icon: Icon.home },
  { id: "inbox", label: "Inbox", icon: Icon.chat },
  { id: "tasks", label: "Housekeeping", icon: Icon.broom },
  { id: "pricing", label: "Pricing", icon: Icon.tag },
  { id: "reports", label: "Reports", icon: Icon.chart },
  { id: "demo", label: "Demo", icon: Icon.sliders },
];

const DEMO_ACTIONS = [
  { action: "send-portal-link", label: "Send check-in link", hint: "WhatsApp the guest their portal link" },
  { action: "trigger-followup", label: "Run the 21:00 follow-up", hint: "Chase guests who haven't arrived yet" },
  { action: "mark-arrived", label: "Mark guest as arrived", hint: "Sets the demo guest to checked in" },
  { action: "change-dates", label: "Move the booking by a day", hint: "Updates housekeeping and alerts the team" },
  { action: "cancel", label: "Cancel the booking", hint: "Cancels tasks and alerts the team" },
  { action: "simulate-failed-whatsapp", label: "Simulate a failed WhatsApp", hint: "Logs a failed delivery and a warning" },
  { action: "mark-hold-paid", label: "Mark the latest hold as paid", hint: "Confirms the newest held extra" },
];

const BOARD_DAYS = 10;
const KANBAN: Array<{ status: string; label: string; hint: string }> = [
  { status: "pending", label: "To prepare", hint: "Waiting for the team" },
  { status: "ready", label: "Ready", hint: "Prepared, awaiting guest" },
  { status: "done", label: "Done", hint: "Signed off" },
];

function statusTone(status: string) {
  if (status === "paid" || status === "confirmed" || status === "done" || status === "ready") return "green" as const;
  if (status === "open" || status === "pending" || status === "active" || status === "processing") return "amber" as const;
  if (status === "failed" || status === "cancelled" || status === "refund_flagged") return "red" as const;
  return "neutral" as const;
}

function guestStatus(r: { status: string; arrived: boolean; registered: boolean }) {
  if (r.status === "cancelled") return { label: "Cancelled", tone: "red" as const, bar: "bg-[repeating-linear-gradient(135deg,#cfc7b6_0_6px,#e5decf_6px_12px)] text-muted" };
  if (r.arrived) return { label: "In house", tone: "dark" as const, bar: "bg-forest text-cream ring-1 ring-brass/60" };
  if (r.registered) return { label: "Ready for arrival", tone: "green" as const, bar: "bg-brand text-cream" };
  return { label: "Awaiting check-in", tone: "amber" as const, bar: "bg-[#f3e2bf] text-[#6b4a12] ring-1 ring-[#d9b56a]" };
}

function dayNumber(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

function brusselsToday(now: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date(now));
}

function cleanText(text: string) {
  return text
    .replace(/\s*\(set TWILIO[^)]*\)/, "")
    .replace(/\s*\(send [^)]*\)/, "")
    .replace(/breakfast breakfast:(\d+):(\d\d):(\d\d)/g, "breakfast for $1 at $2:$3")
    .replace(/early_checkin/g, "early check-in")
    .replace(/late_checkout/g, "late check-out");
}

function shortStamp(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[28px] border border-line bg-cream ${className}`}>{children}</div>;
}

function PageTitle({ eyebrow, children, aside }: { eyebrow: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="fade-up flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="eyebrow text-clay">{eyebrow}</p>
        <h1 className="display mt-3 text-[clamp(40px,5vw,68px)] leading-[0.95]">{children}</h1>
      </div>
      {aside}
    </div>
  );
}

export default function AdminDashboard() {
  const now = useNow(30000);
  const [tab, setTab] = useState<Tab>("today");
  const [status, setStatus] = useState<StatusData | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [pricing, setPricing] = useState<PricingRowData[]>([]);
  const [reports, setReports] = useState<{ rows: ReportRow[]; totals: Record<string, number> } | null>(null);
  const [demoMsg, setDemoMsg] = useState("");
  const [demoBusy, setDemoBusy] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dragOver, setDragOver] = useState("");
  const [source, setSource] = useState<"live" | "demo">("live");

  const loadAll = useCallback(async () => {
    const get = (url: string) => fetch(url, { cache: "no-store" }).then((x) => x.json());
    try {
      const [s, r, t, p, rep] = await Promise.all([
        get("/api/admin/status"),
        get("/api/admin/reservations"),
        get("/api/admin/tasks"),
        get("/api/admin/pricing"),
        get("/api/admin/reports"),
      ]);
      const rows: ReservationRow[] = r.reservations || [];
      const fetched = await Promise.all(rows.map((row) => get(`/api/admin/reservations/${row.id}`).catch(() => null)));
      const map: Record<string, Detail> = {};
      rows.forEach((row, i) => {
        if (fetched[i]?.reservation) map[row.id] = fetched[i] as Detail;
      });
      setStatus(s);
      setReservations(rows);
      setDetails(map);
      setTasks(t.tasks || []);
      setPricing(p.pricing || []);
      setReports(rep);
      setLoaded(true);
    } catch {}
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") await loadAll();
      if (!stopped) timer = setTimeout(tick, 8000);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [loadAll]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setPaletteOpen(false);
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function setTaskStatus(id: string, next: string) {
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, status: next } : t)));
    await fetch("/api/admin/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: next }),
    });
    await loadAll();
  }

  async function savePricing(key: string, scope: string, value: Record<string, unknown>) {
    await fetch("/api/admin/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, scope, value }),
    });
    await loadAll();
  }

  async function demoAction(action: string, extra?: Record<string, unknown>) {
    setDemoBusy(action);
    setDemoMsg("");
    try {
      const res = await fetch("/api/admin/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(extra || {}) }),
      });
      const json = await res.json();
      setDemoMsg(json.message || json.error || "Done.");
      await loadAll();
    } catch {
      setDemoMsg("That action failed — could not reach the server.");
    } finally {
      setDemoBusy("");
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin/login");
  }

  const active = reservations.filter((r) => r.status !== "cancelled");
  const registered = active.filter((r) => r.registered).length;
  const pendingTasks = tasks.filter((t) => t.status === "pending").length;
  const selectedRow = reservations.find((r) => r.id === selectedId) || null;
  const selectedDetail = selectedId ? details[selectedId] : undefined;
  const hour = now === null ? 12 : Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hour: "2-digit", hour12: false }).format(new Date(now)));
  const greeting = hour < 12 ? "Good morning." : hour < 18 ? "Good afternoon." : "Good evening.";

  const activity = useMemo(() => {
    const items = Object.values(details).flatMap((d) => d.timeline.map((ev) => ({ ...ev, guest: d.reservation.guestName, reservationId: d.reservation.id })));
    return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 9);
  }, [details]);

  const byExtra = useMemo(() => {
    const map = new Map<string, { type: string; shown: number; purchased: number; revenue: number }>();
    for (const row of reports?.rows || []) {
      const cur = map.get(row.extraType) || { type: row.extraType, shown: 0, purchased: 0, revenue: 0 };
      cur.shown += Number(row.shown);
      cur.purchased += Number(row.purchased);
      cur.revenue += Number(row.revenue);
      map.set(row.extraType, cur);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [reports]);
  const maxRevenue = Math.max(1, ...byExtra.map((x) => x.revenue));

  const counts: Partial<Record<Tab, number>> = { inbox: status?.counts.conversations, tasks: pendingTasks };

  return (
    <div className="paper-texture min-h-screen lg:pl-[272px]">
      <aside className="grain fixed inset-y-0 left-0 z-30 hidden w-[272px] flex-col bg-forest text-cream lg:flex">
        <div className="relative z-40 flex h-full flex-col p-6">
          <Logo tone="light" />
          <p className="eyebrow mt-2 pl-[46px] text-[9px] text-cream/40">Back of house</p>

          <nav className="mt-10 space-y-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`group relative flex w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-[15px] font-semibold transition ${
                  tab === t.id ? "bg-cream/10 text-cream" : "text-cream/55 hover:bg-cream/5 hover:text-cream"
                }`}
              >
                {tab === t.id && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full bg-brass" />}
                <t.icon className={`h-5 w-5 ${tab === t.id ? "text-brass" : ""}`} />
                {t.label}
                {Boolean(counts[t.id]) && <span className="ml-auto rounded-full bg-cream/10 px-2 py-0.5 text-[11px] tabular-nums text-cream/80">{counts[t.id]}</span>}
              </button>
            ))}
          </nav>

          <button
            onClick={() => setPaletteOpen(true)}
            className="mt-6 flex items-center gap-3 rounded-2xl border border-cream/15 px-4 py-3 text-sm text-cream/55 transition hover:border-cream/40 hover:text-cream"
          >
            <Icon.search className="h-4 w-4" />
            Search or jump to…
            <kbd className="eyebrow ml-auto rounded-md bg-cream/10 px-1.5 py-0.5 text-[10px]">⌘K</kbd>
          </button>

          <a href="/admin/live" className="mt-3 flex items-center gap-3 rounded-2xl border border-brass/40 px-4 py-3 text-sm font-semibold text-brass transition hover:bg-brass/10">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brass" />
            Live reservations
            <Icon.arrowRight className="ml-auto h-4 w-4" />
          </a>

          <div className="mt-auto">
            {status && (
              <div className="space-y-2.5 border-t border-cream/10 pt-5">
                <p className="eyebrow text-[10px] text-cream/40">Systems</p>
                {[
                  { label: "WhatsApp", ok: status.config.twilio, text: status.config.twilio ? "Connected" : "Offline" },
                  { label: "AI concierge", ok: status.config.llm, text: status.config.llm ? "Live" : "Basic mode" },
                  { label: "Payments", ok: true, text: status.config.mollie ? "Mollie" : "Demo" },
                  { label: "Bookings", ok: true, text: status.config.hostify ? "Hostify" : "Sample data" },
                ].map((sys) => (
                  <div key={sys.label} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2.5 text-cream/70">
                      <span className={`h-1.5 w-1.5 rounded-full ${sys.ok ? "bg-emerald-400" : "bg-brass"}`} />
                      {sys.label}
                    </span>
                    <span className="text-cream/45">{sys.text}</span>
                  </div>
                ))}
              </div>
            )}
            <button onClick={() => void logout()} className="mt-5 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-cream/55 transition hover:bg-cream/5 hover:text-cream">
              <Icon.logout className="h-5 w-5" />
              Log out
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-forest px-5 py-3.5 text-cream lg:hidden">
        <Logo tone="light" />
        <div className="flex gap-2">
          <button onClick={() => setPaletteOpen(true)} aria-label="Search" className="flex h-10 w-10 items-center justify-center rounded-full bg-cream/10">
            <Icon.search className="h-[18px] w-[18px]" />
          </button>
          <button onClick={() => void logout()} aria-label="Log out" className="flex h-10 w-10 items-center justify-center rounded-full bg-cream/10">
            <Icon.logout className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] px-5 pb-32 pt-8 sm:px-10 lg:pb-16 lg:pt-12">
        {tab === "today" && (
          <section>
            <PageTitle
              eyebrow={now === null ? "Today" : new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", weekday: "long", day: "numeric", month: "long" }).format(new Date(now))}
              aside={
                <div className="flex rounded-full border border-ink/20 p-1 text-sm font-semibold">
                  {(["live", "demo"] as const).map((key) => (
                    <button key={key} onClick={() => setSource(key)} className={`flex items-center gap-2 rounded-full px-5 py-2.5 transition ${source === key ? "bg-forest text-cream" : "text-muted hover:text-ink"}`}>
                      {key === "live" && <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${source === key ? "bg-brass" : "bg-brand"}`} />}
                      {key === "live" ? "Live bookings" : "Demo guest"}
                    </button>
                  ))}
                </div>
              }
            >
              {greeting.replace(".", "")}
              <em>.</em>
            </PageTitle>
            {source === "live" && <LiveToday now={now} />}
            {source === "demo" && (
              <>
            <p className="mt-4 max-w-xl text-lg text-muted">
              {loaded
                ? `${active.length} ${active.length === 1 ? "stay" : "stays"} on the books, ${active.length - registered} still to check in online and ${pendingTasks} ${pendingTasks === 1 ? "home" : "homes"} to prepare.`
                : "Gathering today's picture…"}
            </p>

            {status && (status.warnings.length > 0 || !status.config.admin) && (
              <div className="mt-6 overflow-hidden rounded-2xl border border-[#d9b56a] bg-[#f3e2bf]/60">
                <button onClick={() => setAlertsOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-semibold text-[#6b4a12]">
                  <span className="flex items-center gap-2.5">
                    <Icon.alert className="h-4 w-4 shrink-0" />
                    {status.warnings.length > 0
                      ? `${status.warnings.length} ${status.warnings.length === 1 ? "item needs" : "items need"} your attention`
                      : "Demo mode: this dashboard is open without a password"}
                  </span>
                  <span className="eyebrow text-[10px]">{alertsOpen ? "Hide" : "View"}</span>
                </button>
                {alertsOpen && (
                  <ul className="space-y-2 border-t border-[#d9b56a]/60 px-5 py-4 text-sm text-[#6b4a12]">
                    {!status.config.admin && <li>This dashboard is open without a password while in demo mode.</li>}
                    {status.warnings.slice(0, 6).map((w) => (
                      <li key={w.id}>
                        {cleanText(w.text)} {w.property ? `· ${w.property}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
              <StayBoard reservations={reservations} now={now} onOpen={setSelectedId} />

              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1">
                <div className="grain relative overflow-hidden rounded-[28px] bg-forest p-6 text-cream">
                  <div className="relative z-40 flex items-center gap-5">
                    <Ring value={active.length ? registered / active.length : 0} />
                    <div>
                      <p className="eyebrow text-brass">Online check-in</p>
                      <p className="display mt-2 text-5xl leading-none">
                        {registered}
                        <span className="text-cream/40">/{active.length}</span>
                      </p>
                      <p className="mt-2 text-sm text-cream/60">guests ready before arrival</p>
                    </div>
                  </div>
                </div>

                <Panel className="p-6">
                  <p className="eyebrow text-clay">Concierge revenue</p>
                  <p className="display mt-2 text-6xl leading-none">
                    <CountUp value={reports?.totals.extrasRevenue || 0} prefix="€" />
                  </p>
                  <div className="mt-6 space-y-3.5">
                    {byExtra.length === 0 && <p className="text-sm text-muted">Extras sold by the concierge appear here.</p>}
                    {byExtra.map((x, i) => (
                      <div key={x.type}>
                        <div className="flex justify-between text-[13px]">
                          <span className="font-semibold">{extraLabel(x.type)}</span>
                          <span className="tabular-nums text-muted">{eur(x.revenue)}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
                          <div className="grow-x h-full rounded-full bg-gradient-to-r from-brand to-[#3d7a62]" style={{ width: `${Math.max(4, (x.revenue / maxRevenue) * 100)}%`, ["--delay" as string]: `${i * 120}ms` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
              <Panel className="overflow-hidden">
                <div className="flex items-center justify-between px-6 pb-2 pt-6">
                  <h2 className="display text-3xl">Guests</h2>
                  <p className="eyebrow text-muted">{reservations.length} total</p>
                </div>
                <ul>
                  {reservations.map((r) => {
                    const gs = guestStatus(r);
                    const extrasTotal = r.extras.reduce((sum, e) => sum + e.amount, 0);
                    return (
                      <li key={r.id} className="border-t border-hairline first:border-t-0">
                        <button onClick={() => setSelectedId(r.id)} className="group flex w-full items-center gap-4 px-6 py-4 text-left transition hover:bg-surface/50">
                          <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl">
                            <img src={propertyPhoto(r.property)} alt="" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="display block truncate text-2xl leading-tight">{r.guestName}</span>
                            <span className="mt-0.5 block truncate text-sm text-muted">
                              {r.property} · {prettyDate(r.checkinDate, { day: "numeric", month: "short" })} – {prettyDate(r.checkoutDate, { day: "numeric", month: "short" })} · {r.guests} {r.guests === 1 ? "guest" : "guests"}
                            </span>
                          </span>
                          <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
                            {extrasTotal > 0 && <Pill tone="blue">+{eur(extrasTotal)} extras</Pill>}
                            {r.activeHolds.length > 0 && <Pill tone="amber">Hold · {extraLabel(r.activeHolds[0].extraType)}</Pill>}
                            {r.needsFollowUp && <Pill tone="red">Follow up</Pill>}
                            <Pill tone={gs.tone}>{gs.label}</Pill>
                          </span>
                          <Icon.chevronRight className="h-5 w-5 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-ink" />
                        </button>
                      </li>
                    );
                  })}
                  {loaded && reservations.length === 0 && <li className="px-6 py-12 text-center text-muted">No reservations yet.</li>}
                </ul>
              </Panel>

              <Panel className="p-6">
                <div className="flex items-center justify-between">
                  <h2 className="display text-3xl">Activity</h2>
                  <span className="flex items-center gap-2 text-[11px] font-semibold text-brand">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                    Live
                  </span>
                </div>
                <ol className="mt-5">
                  {activity.map((ev, i) => (
                    <li key={ev.id} className="relative flex gap-3.5 pb-5 last:pb-0">
                      {i < activity.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-line" />}
                      <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${ev.kind === "warning" ? "bg-brass" : ev.kind === "payment" ? "bg-clay" : "bg-brand"}`} />
                      <button onClick={() => setSelectedId(ev.reservationId)} className="min-w-0 text-left">
                        <p className="line-clamp-2 text-[13px] leading-snug">{cleanText(ev.text)}</p>
                        <p className="eyebrow mt-1 text-[9px] text-muted">
                          {ev.guest} · {shortStamp(ev.at)}
                        </p>
                      </button>
                    </li>
                  ))}
                  {loaded && activity.length === 0 && <li className="text-sm text-muted">Nothing has happened yet today.</li>}
                </ol>
              </Panel>
            </div>
              </>
            )}
          </section>
        )}

        {tab === "inbox" && (
          <section>
            <PageTitle eyebrow="Guest messaging">
              The <em>inbox.</em>
            </PageTitle>
            <div className="mt-8">
              <InboxPanel />
            </div>
          </section>
        )}

        {tab === "tasks" && (
          <section>
            <PageTitle eyebrow="Housekeeping board">
              Homes to <em>prepare.</em>
            </PageTitle>
            <p className="mt-4 text-muted">Drag a card between columns, or use the buttons. The board updates itself when a guest buys an early check-in.</p>
            <div className="mt-8 grid gap-5 lg:grid-cols-3">
              {KANBAN.map((col) => {
                const list = tasks.filter((t) => t.status === col.status);
                return (
                  <div
                    key={col.status}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(col.status);
                    }}
                    onDragLeave={() => setDragOver((c) => (c === col.status ? "" : c))}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver("");
                      const id = e.dataTransfer.getData("text/task");
                      if (id) void setTaskStatus(id, col.status);
                    }}
                    className={`min-h-[320px] rounded-[28px] border p-4 transition ${dragOver === col.status ? "border-brand bg-brand-soft/60" : "border-line bg-surface/40"}`}
                  >
                    <div className="flex items-center justify-between px-2 pb-4 pt-2">
                      <div>
                        <h2 className="display text-2xl">{col.label}</h2>
                        <p className="text-xs text-muted">{col.hint}</p>
                      </div>
                      <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-cream px-2 text-sm font-bold tabular-nums">{list.length}</span>
                    </div>
                    <div className="space-y-3">
                      {list.map((task) => (
                        <article
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/task", task.id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          className="pop cursor-grab overflow-hidden rounded-3xl border border-line bg-cream shadow-soft active:cursor-grabbing"
                        >
                          <div className="relative h-24">
                            <img src={propertyPhoto(task.property?.name || "")} alt="" className="h-full w-full object-cover" />
                            <div className="absolute inset-0 bg-gradient-to-t from-forest/85 to-transparent" />
                            <p className="display absolute bottom-3 left-4 text-2xl text-cream">{task.property?.name}</p>
                            <span className="absolute right-3 top-3 rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold">Ready by {task.readyBy}</span>
                          </div>
                          <div className="p-4">
                            <p className="eyebrow text-[10px] text-muted">{prettyDate(task.date, { weekday: "long", day: "numeric", month: "long" })}</p>
                            {task.history && task.history.length > 0 && <p className="mt-2 line-clamp-2 text-[13px] leading-snug">{task.history[task.history.length - 1].text}</p>}
                            <div className="mt-3 flex gap-2">
                              {KANBAN.filter((k) => k.status !== task.status).map((k) => (
                                <button
                                  key={k.status}
                                  onClick={() => void setTaskStatus(task.id, k.status)}
                                  className="rounded-full border border-ink/20 px-3 py-1.5 text-[11px] font-semibold transition hover:border-ink hover:bg-ink hover:text-cream"
                                >
                                  {k.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </article>
                      ))}
                      {list.length === 0 && <p className="rounded-3xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">Drop a home here</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {tab === "pricing" && (
          <section>
            <PageTitle eyebrow="Rate card">
              What the concierge <em>quotes.</em>
            </PageTitle>
            <p className="mt-4 text-muted">Change a price and the concierge uses it in the very next conversation. All amounts in euros.</p>
            <div className="mt-8 grid gap-6 xl:grid-cols-2">
              {["early_checkin", "late_checkout", "breakfast", "upgrade"].map((key) => {
                const rows = pricing.filter((p) => p.key === key);
                if (rows.length === 0) return null;
                return (
                  <Panel key={key} className="p-6">
                    <h2 className="display text-3xl">{extraLabel(key)}</h2>
                    <div className="mt-4 divide-y divide-hairline">
                      {rows.map((row) => (
                        <PricingRow key={`${row.id}-${JSON.stringify(row.value)}`} row={row} onSave={(value) => savePricing(row.key, row.scope, value)} />
                      ))}
                    </div>
                  </Panel>
                );
              })}
            </div>
          </section>
        )}

        {tab === "reports" && reports && (
          <section>
            <PageTitle eyebrow="Performance">
              What guests <em>said yes to.</em>
            </PageTitle>
            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              {[
                { label: "Extras revenue", value: reports.totals.extrasRevenue || 0, note: "Upsells sold by the concierge", dark: true },
                { label: "Tourist tax", value: reports.totals.touristTax || 0, note: "Collected, reported separately", dark: false },
                { label: "Deposits held", value: reports.totals.deposits || 0, note: "Refundable after check-out", dark: false },
              ].map((card) => (
                <div key={card.label} className={`rounded-[28px] p-6 ${card.dark ? "grain bg-forest text-cream" : "border border-line bg-cream"}`}>
                  <p className={`eyebrow relative z-40 ${card.dark ? "text-brass" : "text-clay"}`}>{card.label}</p>
                  <p className="display relative z-40 mt-3 text-6xl leading-none">
                    <CountUp value={card.value} prefix="€" />
                  </p>
                  <p className={`relative z-40 mt-3 text-sm ${card.dark ? "text-cream/60" : "text-muted"}`}>{card.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <Panel className="p-6">
                <h2 className="display text-3xl">Offer to purchase</h2>
                <p className="mt-1 text-sm text-muted">How often an offered extra was bought.</p>
                <div className="mt-6 space-y-6">
                  {byExtra.length === 0 && <p className="text-sm text-muted">No extras have been offered yet.</p>}
                  {byExtra.map((x, i) => {
                    const rate = x.shown > 0 ? Math.round((x.purchased / x.shown) * 100) : 0;
                    return (
                      <div key={x.type}>
                        <div className="flex items-end justify-between">
                          <span className="font-semibold">{extraLabel(x.type)}</span>
                          <span className="display text-3xl leading-none">{rate}%</span>
                        </div>
                        <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-surface">
                          <div className="grow-x h-full rounded-full bg-clay" style={{ width: `${Math.max(rate, 2)}%`, ["--delay" as string]: `${i * 120}ms` }} />
                        </div>
                        <p className="eyebrow mt-2 text-[10px] text-muted">
                          {x.shown} offered · {x.purchased} purchased
                        </p>
                      </div>
                    );
                  })}
                </div>
              </Panel>

              <Panel className="overflow-hidden">
                <div className="px-6 pt-6">
                  <h2 className="display text-3xl">By slot</h2>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="eyebrow border-y border-hairline bg-surface/50 text-left text-[10px] text-muted">
                        <th className="px-6 py-3 font-normal">Extra</th>
                        <th className="px-3 py-3 font-normal">Home</th>
                        <th className="px-3 py-3 font-normal">Slot</th>
                        <th className="px-3 py-3 text-right font-normal">Offered</th>
                        <th className="px-3 py-3 text-right font-normal">Sold</th>
                        <th className="px-6 py-3 text-right font-normal">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {reports.rows.map((row, i) => (
                        <tr key={i} className="transition hover:bg-surface/50">
                          <td className="px-6 py-3.5 font-semibold">{extraLabel(String(row.extraType))}</td>
                          <td className="px-3 py-3.5 text-muted">{String(row.propertyType)}</td>
                          <td className="px-3 py-3.5 text-muted">{String(row.slot)}</td>
                          <td className="px-3 py-3.5 text-right tabular-nums">{Number(row.shown)}</td>
                          <td className="px-3 py-3.5 text-right tabular-nums">{Number(row.purchased)}</td>
                          <td className="px-6 py-3.5 text-right font-semibold tabular-nums">{eur(Number(row.revenue))}</td>
                        </tr>
                      ))}
                      {reports.rows.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-6 py-12 text-center text-muted">
                            No extras offered or purchased yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>
          </section>
        )}

        {tab === "demo" && (
          <section>
            <PageTitle eyebrow="Demo controls">
              Make something <em>happen.</em>
            </PageTitle>
            <p className="mt-4 text-muted">Trigger real-world events and watch the system respond.</p>
            {demoMsg && (
              <div className="pop mt-6 flex items-start gap-3 rounded-2xl bg-forest px-5 py-4 text-sm font-medium text-cream">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brass text-forest">
                  <Icon.check className="h-3 w-3" strokeWidth={3} />
                </span>
                <p>{demoMsg}</p>
              </div>
            )}
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {DEMO_ACTIONS.map((b, i) => (
                <button
                  key={b.action}
                  onClick={() => void demoAction(b.action, b.action === "change-dates" ? { days: 1 } : undefined)}
                  disabled={demoBusy !== ""}
                  className="group flex items-start gap-4 rounded-[28px] border border-line bg-cream p-6 text-left transition hover:-translate-y-1 hover:shadow-card disabled:opacity-50"
                >
                  <span className="display text-3xl leading-none text-clay">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1">
                    <span className="block text-[17px] font-bold leading-tight">{demoBusy === b.action ? "Working…" : b.label}</span>
                    <span className="mt-1 block text-sm text-muted">{b.hint}</span>
                  </span>
                  <Icon.arrowRight className="mt-1 h-5 w-5 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-ink" />
                </button>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-[#e0a48f] bg-[#f3d5cb]/50 p-6">
              <div>
                <p className="display text-2xl">Start over</p>
                <p className="mt-1 text-sm text-muted">Wipes every booking, chat and payment and loads fresh sample data.</p>
              </div>
              <button
                onClick={() => {
                  if (window.confirm("Reset all demo data? This clears every chat, payment and booking.")) void demoAction("reset");
                }}
                disabled={demoBusy !== ""}
                className="rounded-full bg-[#8a2f16] px-6 py-3 text-sm font-semibold text-cream transition hover:bg-[#6f2410] disabled:opacity-50"
              >
                {demoBusy === "reset" ? "Resetting…" : "Reset demo data"}
              </button>
            </div>
          </section>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-cream/10 bg-forest px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 text-cream lg:hidden">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 text-[10px] font-semibold ${tab === t.id ? "text-brass" : "text-cream/50"}`}>
            <t.icon className="h-5 w-5" />
            {t.label}
          </button>
        ))}
      </nav>

      {selectedId && (
        <div className="fixed inset-0 z-50">
          <button aria-label="Close" onClick={() => setSelectedId(null)} className="absolute inset-0 bg-forest/60 backdrop-blur-sm" />
          <aside className="slide-in paper-texture absolute inset-y-0 right-0 flex w-full max-w-[540px] flex-col shadow-float">
            <div className="grain relative h-52 shrink-0 overflow-hidden bg-forest text-cream">
              <img src={propertyPhoto(selectedRow?.property || "")} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/40 to-forest/30" />
              <button onClick={() => setSelectedId(null)} aria-label="Close" className="glass absolute right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-full">
                <Icon.close className="h-5 w-5" />
              </button>
              <div className="absolute inset-x-6 bottom-5 z-40">
                <p className="eyebrow text-brass">{selectedRow?.property}</p>
                <p className="display mt-1 text-5xl leading-none">{selectedRow?.guestName}</p>
              </div>
            </div>

            <div className="flex-1 space-y-8 overflow-y-auto px-6 py-6">
              {!selectedDetail ? (
                <div className="space-y-4">
                  <div className="skeleton h-24 rounded-2xl" />
                  <div className="skeleton h-40 rounded-2xl" />
                </div>
              ) : (
                <DetailBody detail={selectedDetail} />
              )}
            </div>

            {selectedDetail && (
              <div className="border-t border-line bg-cream px-6 py-4">
                <a
                  href={`/g/${selectedDetail.reservation.portalToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex w-full items-center justify-center gap-2 rounded-full bg-brand px-6 py-4 font-semibold text-cream transition hover:bg-brand-dark"
                >
                  Open guest portal
                  <Icon.external className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              </div>
            )}
          </aside>
        </div>
      )}

      {paletteOpen && (
        <CommandPalette
          reservations={reservations}
          onClose={() => setPaletteOpen(false)}
          onTab={(t) => {
            setTab(t);
            setPaletteOpen(false);
          }}
          onOpen={(id) => {
            setTab("today");
            setSelectedId(id);
            setPaletteOpen(false);
          }}
        />
      )}
    </div>
  );
}

function Ring({ value }: { value: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0 -rotate-90">
      <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(252,249,242,0.12)" strokeWidth="7" />
      <circle
        cx="50"
        cy="50"
        r={radius}
        fill="none"
        stroke="#c9a66b"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - value)}
        style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(0.2, 0.8, 0.2, 1)" }}
      />
    </svg>
  );
}

function StayBoard({ reservations, now, onOpen }: { reservations: ReservationRow[]; now: number | null; onOpen: (id: string) => void }) {
  if (now === null) return <div className="skeleton h-[340px] rounded-[28px]" />;
  const todayStr = brusselsToday(now);
  const today = dayNumber(todayStr);
  const start = today - 2;
  const days = Array.from({ length: BOARD_DAYS }, (_, i) => {
    const date = new Date((start + i) * 86400000);
    return {
      n: start + i,
      weekday: new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(date),
      day: date.getUTCDate(),
    };
  });
  const properties = [...new Set(reservations.map((r) => r.property))].sort();
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(now));
  const dayFraction = (Number(parts.find((p) => p.type === "hour")?.value) % 24) / 24 + Number(parts.find((p) => p.type === "minute")?.value) / 1440;
  const nowLeft = ((today - start + dayFraction) / BOARD_DAYS) * 100;

  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-cream">
      <div className="flex items-center justify-between px-6 pt-6">
        <h2 className="display text-3xl">Stay board</h2>
        <div className="hidden items-center gap-4 text-[11px] font-semibold text-muted sm:flex">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#e9c987]" />
            Awaiting check-in
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-brand" />
            Ready
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-forest ring-1 ring-brass" />
            In house
          </span>
        </div>
      </div>
      <div className="no-scrollbar overflow-x-auto px-6 pb-6 pt-5">
        <div className="min-w-[720px]">
          <div className="grid" style={{ gridTemplateColumns: `110px repeat(${BOARD_DAYS}, minmax(0, 1fr))` }}>
            <span />
            {days.map((d) => (
              <div key={d.n} className="pb-3 text-center">
                <p className="eyebrow text-[9px] text-muted">{d.weekday}</p>
                <p className={`mx-auto mt-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold tabular-nums ${d.n === today ? "bg-clay text-cream" : ""}`}>{d.day}</p>
              </div>
            ))}
          </div>
          {properties.map((property) => (
            <div key={property} className="grid items-center border-t border-hairline" style={{ gridTemplateColumns: "110px minmax(0, 1fr)" }}>
              <p className="display py-5 text-xl">{property}</p>
              <div className="relative h-[68px]">
                <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${BOARD_DAYS}, minmax(0, 1fr))` }}>
                  {days.map((d) => (
                    <span key={d.n} className={`border-l border-dashed border-hairline ${d.n === today ? "bg-clay/[0.06]" : ""}`} />
                  ))}
                </div>
                <span className="absolute inset-y-0 z-10 w-px bg-clay" style={{ left: `${nowLeft}%` }} />
                {reservations
                  .filter((r) => r.property === property)
                  .map((r, i) => {
                    const from = dayNumber(r.checkinDate) - start + 0.62;
                    const to = dayNumber(r.checkoutDate) - start + 0.42;
                    const left = Math.max(0, from);
                    const right = Math.min(BOARD_DAYS, to);
                    if (right <= left) return null;
                    const gs = guestStatus(r);
                    return (
                      <button
                        key={r.id}
                        onClick={() => onOpen(r.id)}
                        title={`${r.guestName} · ${gs.label}`}
                        className={`grow-x absolute top-1/2 z-20 flex h-11 -translate-y-1/2 items-center gap-2 overflow-hidden rounded-full px-1.5 text-left text-[13px] font-semibold shadow-soft transition hover:z-30 hover:scale-[1.03] ${gs.bar}`}
                        style={{ left: `${(left / BOARD_DAYS) * 100}%`, width: `${((right - left) / BOARD_DAYS) * 100}%`, ["--delay" as string]: `${i * 120}ms` }}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream/90 text-[11px] font-bold text-forest">
                          {r.guestName
                            .split(" ")
                            .map((p) => p[0])
                            .join("")
                            .slice(0, 2)}
                        </span>
                        <span className="truncate pr-3">{r.guestName}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
          {properties.length === 0 && <p className="border-t border-hairline py-12 text-center text-muted">No stays to show.</p>}
        </div>
      </div>
    </div>
  );
}

function CommandPalette({ reservations, onClose, onTab, onOpen }: { reservations: ReservationRow[]; onClose: () => void; onTab: (t: Tab) => void; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo(() => {
    const all = [
      ...TABS.map((t) => ({ key: `tab-${t.id}`, label: `Go to ${t.label}`, hint: "Section", icon: t.icon, run: () => onTab(t.id) })),
      ...reservations.map((r) => ({ key: `res-${r.id}`, label: r.guestName, hint: `${r.property} · ${prettyDate(r.checkinDate, { day: "numeric", month: "short" })}`, icon: Icon.users, run: () => onOpen(r.id) })),
      ...reservations.map((r) => ({
        key: `portal-${r.id}`,
        label: `Open ${r.guestName}'s guest portal`,
        hint: "New tab",
        icon: Icon.external,
        run: () => {
          window.open(`/g/${r.portalToken}`, "_blank");
          onClose();
        },
      })),
    ];
    const q = query.trim().toLowerCase();
    return q ? all.filter((item) => `${item.label} ${item.hint}`.toLowerCase().includes(q)) : all;
  }, [query, reservations, onTab, onOpen, onClose]);

  const activeIndex = Math.min(index, Math.max(0, items.length - 1));

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[14vh]">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-forest/60 backdrop-blur-sm" />
      <div className="pop relative w-full max-w-xl overflow-hidden rounded-[28px] bg-cream shadow-float">
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Icon.search className="h-5 w-5 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex(Math.min(items.length - 1, activeIndex + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex(Math.max(0, activeIndex - 1));
              }
              if (e.key === "Enter") items[activeIndex]?.run();
            }}
            placeholder="Search guests, homes or sections…"
            className="w-full bg-transparent py-5 text-lg outline-none placeholder:text-muted/70"
          />
          <kbd className="eyebrow rounded-md bg-surface px-2 py-1 text-[10px] text-muted">Esc</kbd>
        </div>
        <ul className="max-h-[46vh] overflow-y-auto p-2">
          {items.map((item, i) => (
            <li key={item.key}>
              <button
                onClick={item.run}
                onMouseEnter={() => setIndex(i)}
                className={`flex w-full items-center gap-3.5 rounded-2xl px-4 py-3 text-left transition ${i === activeIndex ? "bg-forest text-cream" : ""}`}
              >
                <item.icon className={`h-5 w-5 shrink-0 ${i === activeIndex ? "text-brass" : "text-muted"}`} />
                <span className="flex-1 truncate font-semibold">{item.label}</span>
                <span className={`eyebrow text-[10px] ${i === activeIndex ? "text-cream/60" : "text-muted"}`}>{item.hint}</span>
              </button>
            </li>
          ))}
          {items.length === 0 && <li className="px-4 py-10 text-center text-muted">Nothing matches “{query}”.</li>}
        </ul>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="eyebrow text-clay">{children}</h3>;
}

function DetailBody({ detail }: { detail: Detail }) {
  const r = detail.reservation;
  const gs = guestStatus(r);
  return (
    <>
      <div>
        <div className="flex flex-wrap gap-1.5">
          <Pill tone={gs.tone}>{gs.label}</Pill>
          <Pill tone="neutral">via {r.channel}</Pill>
          {r.needsFollowUp && <Pill tone="red">Needs follow-up</Pill>}
          {r.idPhotoPath && <Pill tone="green">ID uploaded</Pill>}
        </div>
        <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-3xl border border-line bg-cream">
          <div className="p-5">
            <p className="eyebrow text-[10px] text-muted">Check-in</p>
            <p className="display mt-1.5 text-3xl leading-none">{prettyDate(r.checkinDate, { day: "numeric", month: "short" })}</p>
            <p className="mt-1.5 text-sm text-muted">from {r.checkinTime}</p>
          </div>
          <div className="border-l border-dashed border-line p-5">
            <p className="eyebrow text-[10px] text-muted">Check-out</p>
            <p className="display mt-1.5 text-3xl leading-none">{prettyDate(r.checkoutDate, { day: "numeric", month: "short" })}</p>
            <p className="mt-1.5 text-sm text-muted">by {r.checkoutTime}</p>
          </div>
        </div>
        <dl className="mt-5 space-y-3 text-sm">
          <Row label="Party" value={`${r.guests} ${r.guests === 1 ? "guest" : "guests"} · ${r.bedrooms} bedroom${r.bedrooms === 1 ? "" : "s"}`} />
          <Row label="Phone" value={r.guestPhone || "Not provided yet"} />
          <Row label="Email" value={r.guestEmail || "Not provided yet"} />
          <Row label="Door access" value={r.accessReleaseTime ? `Released at ${r.accessReleaseTime}` : "Not released yet"} />
        </dl>
      </div>

      {detail.payments.length > 0 && (
        <div>
          <SectionTitle>Payments</SectionTitle>
          <ul className="mt-3 divide-y divide-hairline rounded-3xl border border-line bg-cream">
            {detail.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <p className="text-sm font-semibold">{p.kind === "registration" ? "Tourist tax & deposit" : extraLabel(p.extraType || "Extra")}</p>
                  <p className="eyebrow mt-0.5 text-[9px] text-muted">{shortStamp(p.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold tabular-nums">{eur(p.amount)}</span>
                  <Pill tone={statusTone(p.status)}>{titleCase(p.status)}</Pill>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detail.tasks.length > 0 && (
        <div>
          <SectionTitle>Housekeeping</SectionTitle>
          <ul className="mt-3 space-y-2">
            {detail.tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-cream px-5 py-3.5 text-sm">
                <span>
                  <span className="font-semibold">{prettyDate(t.date, { day: "numeric", month: "short" })}</span>
                  <span className="text-muted"> · ready by {t.readyBy}</span>
                </span>
                <Pill tone={statusTone(t.status)}>{titleCase(t.status)}</Pill>
              </li>
            ))}
          </ul>
        </div>
      )}

      {detail.timeline.length > 0 && (
        <div>
          <SectionTitle>Activity</SectionTitle>
          <ol className="mt-4">
            {detail.timeline.map((ev, i) => (
              <li key={ev.id} className="relative flex gap-4 pb-5 last:pb-0">
                {i < detail.timeline.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-line" />}
                <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ${ev.kind === "warning" ? "bg-brass" : ev.kind === "payment" ? "bg-clay" : "bg-brand"}`} />
                <div className="min-w-0">
                  <p className="break-words text-sm leading-relaxed">{cleanText(ev.text)}</p>
                  <p className="eyebrow mt-1 text-[9px] text-muted">{shortStamp(ev.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {detail.chatMessages.length > 0 && (
        <div>
          <SectionTitle>Concierge conversation</SectionTitle>
          <div className="mt-3 space-y-2 rounded-3xl bg-forest p-4">
            {detail.chatMessages.slice(-12).map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13px] ${
                    m.role === "user" ? "rounded-br-md bg-cream text-forest" : "rounded-bl-md bg-cream/10 text-cream"
                  }`}
                >
                  {m.text.replace(/https?:\/\/\S+/g, "[payment link]")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 truncate text-right font-semibold">{value}</dd>
    </div>
  );
}

function scopeLabel(key: string, scope: string) {
  if (scope === "all") return "All homes";
  if (/^\d+$/.test(scope)) return `${scope}-bedroom homes`;
  return key === "upgrade" ? `From ${scope}` : scope;
}

function fieldLabel(field: string) {
  if (/^\d{2}:\d{2}$/.test(field)) return field;
  return titleCase(field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());
}

function PricingRow({ row, onSave }: { row: PricingRowData; onSave: (v: Record<string, unknown>) => Promise<void> }) {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(row.value).map(([k, v]) => [k, Array.isArray(v) ? v.join(", ") : String(v)])),
  );
  const [saving, setSaving] = useState(false);
  const dirty = Object.entries(row.value).some(([k, v]) => draft[k] !== (Array.isArray(v) ? v.join(", ") : String(v)));

  async function save() {
    const next: Record<string, unknown> = {};
    for (const [k, original] of Object.entries(row.value)) {
      const raw = draft[k] ?? "";
      if (typeof original === "number") {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0) return;
        next[k] = n;
      } else if (Array.isArray(original)) {
        next[k] = raw.split(",").map((part) => part.trim()).filter(Boolean);
      } else {
        next[k] = raw;
      }
    }
    setSaving(true);
    await onSave(next);
    setSaving(false);
  }

  return (
    <div className="py-5 first:pt-2 last:pb-1">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow text-muted">{scopeLabel(row.key, row.scope)}</p>
        <button
          onClick={() => void save()}
          disabled={!dirty || saving}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${dirty ? "bg-clay text-cream hover:bg-clay-dark" : "bg-surface text-muted"}`}
        >
          {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(row.value).map(([field, original]) => {
          const numeric = typeof original === "number";
          const changed = draft[field] !== (Array.isArray(original) ? original.join(", ") : String(original));
          return (
            <label key={field} className={numeric ? "" : "col-span-2"}>
              <span className="mb-1.5 block text-xs font-semibold">{fieldLabel(field)}</span>
              <span className={`flex items-center rounded-2xl border bg-paper px-3.5 transition focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(29,70,54,0.14)] ${changed ? "border-clay" : "border-line"}`}>
                {numeric && <span className="display text-lg text-muted">€</span>}
                <input
                  value={draft[field] ?? ""}
                  inputMode={numeric ? "decimal" : "text"}
                  onChange={(e) => setDraft((d) => ({ ...d, [field]: e.target.value }))}
                  className={`w-full min-w-0 bg-transparent px-2 py-3 outline-none ${numeric ? "display text-2xl tabular-nums" : "text-sm font-semibold"}`}
                />
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
