"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon, Logo, PHOTOS, eur, extraLabel, prettyDate } from "@/components/brand";
import { Confetti, Reveal, Tilt, brusselsInstant, useNow, useScrollY } from "@/components/motion";

interface PortalData {
  reservation: {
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
    accessReleaseTime: string | null;
    guestPhone: string | null;
    guestEmail: string | null;
    idPhotoPath: string | null;
    touristTaxCollectedByPlatform: boolean;
  };
  amounts: { touristTax: number; deposit: number; total: number; nights: number };
  extras: Array<{ type: string; amount: number; details: unknown }>;
  payments: Array<{ id: string; kind: string; extraType: string | null; amount: number; status: string }>;
  holds: Array<{ id: string; extraType: string; slot: string; amount: number; expiresAt: string }>;
  chatMessages: Array<{ id: string; role: string; text: string; createdAt: string }>;
  tasks: Array<{ id: string; readyBy: string; status: string }>;
  config: { llm: boolean; llmProvider: string; mollie: boolean };
}

const GALLERY = [
  { src: PHOTOS.living, label: "Living & dining" },
  { src: PHOTOS.bedroom, label: "Bedroom" },
  { src: PHOTOS.kitchen, label: "Kitchen" },
  { src: PHOTOS.bathroom, label: "Bathroom" },
  { src: PHOTOS.lounge, label: "Reading corner" },
];

const EXTRAS = [
  { type: "early_checkin", photo: PHOTOS.corner, kicker: "Arrive sooner", title: "Early check-in", text: "Drop your bags and settle in from midday.", ask: "Can I check in early?", icon: Icon.sun },
  { type: "breakfast", photo: PHOTOS.breakfast, kicker: "At your door", title: "Breakfast basket", text: "Fresh, local and delivered at the time you choose.", ask: "Can we get breakfast delivered?", icon: Icon.coffee },
  { type: "late_checkout", photo: PHOTOS.calm, kicker: "No rush", title: "Late check-out", text: "Keep the keys a little longer on your last day.", ask: "Can I check out later?", icon: Icon.moon },
  { type: "upgrade", photo: PHOTOS.suite, kicker: "More room", title: "Upgrade your home", text: "Move to a larger apartment for the whole stay.", ask: "Is an upgrade available?", icon: Icon.up },
];

const STEPS = ["Contact", "Identity", "Confirm"];

function renderMessage(text: string) {
  const isPayLink = (part: string | undefined) => Boolean(part && /^https?:\/\/\S+\/g\/[^/]+\/pay\//.test(part));
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, i) => {
    if (!/^https?:\/\//.test(part)) {
      let chunk = part;
      if (isPayLink(parts[i + 1])) chunk = chunk.replace(/\s+$/, "");
      if (isPayLink(parts[i - 1])) chunk = chunk.replace(/^\s+/, "");
      return chunk ? <span key={i}>{chunk}</span> : null;
    }
    if (isPayLink(part)) {
      return (
        <a
          key={i}
          href={part}
          className="group my-2.5 flex items-center justify-between gap-3 rounded-2xl bg-clay px-4 py-3.5 text-sm font-semibold text-cream transition hover:bg-clay-dark"
        >
          <span className="flex items-center gap-2.5">
            <Icon.lock className="h-4 w-4" />
            Complete payment
          </span>
          <Icon.arrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </a>
      );
    }
    return (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">
        {part}
      </a>
    );
  });
}

function Countdown({ target, arrived }: { target: number; arrived: boolean }) {
  const now = useNow();
  if (arrived) {
    return (
      <div className="glass rounded-3xl px-6 py-5 text-cream">
        <p className="eyebrow text-cream/70">Status</p>
        <p className="display mt-1 text-3xl">
          You&apos;re <em>home.</em>
        </p>
      </div>
    );
  }
  if (now === null) return <div className="glass h-[108px] w-[340px] max-w-full rounded-3xl" />;
  const diff = target - now;
  if (diff <= 0) {
    return (
      <div className="glass rounded-3xl px-6 py-5 text-cream">
        <p className="eyebrow text-cream/70">Check-in</p>
        <p className="display mt-1 text-3xl">
          Your home is <em>ready.</em>
        </p>
      </div>
    );
  }
  const units = [
    { label: "days", value: Math.floor(diff / 86400000) },
    { label: "hours", value: Math.floor(diff / 3600000) % 24 },
    { label: "min", value: Math.floor(diff / 60000) % 60 },
    { label: "sec", value: Math.floor(diff / 1000) % 60 },
  ];
  return (
    <div className="glass rounded-3xl px-5 py-4 text-cream sm:px-6 sm:py-5">
      <p className="eyebrow text-cream/70">Check-in opens in</p>
      <div className="mt-2 flex items-end gap-3 sm:gap-4">
        {units.map((u, i) => (
          <div key={u.label} className="flex items-end gap-3 sm:gap-4">
            <div className="text-center">
              <p className="display overflow-hidden text-[40px] leading-none tabular-nums sm:text-[52px]">
                <span key={u.value} className="tick">
                  {String(u.value).padStart(2, "0")}
                </span>
              </p>
              <p className="eyebrow mt-1.5 text-[9px] text-cream/60">{u.label}</p>
            </div>
            {i < units.length - 1 && <span className="display pb-6 text-2xl text-cream/35">:</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Barcode({ seed }: { seed: string }) {
  const bars = Array.from({ length: 42 }, (_, i) => 1 + ((seed.charCodeAt(i % seed.length) + i * 7) % 4));
  return (
    <div className="flex h-12 items-stretch gap-[2px]" aria-hidden="true">
      {bars.map((w, i) => (
        <span key={i} className="bg-ink" style={{ width: w, opacity: i % 5 === 0 ? 0.45 : 0.9 }} />
      ))}
    </div>
  );
}

function Lightbox({ index, onClose, onMove }: { index: number; onClose: () => void; onMove: (delta: number) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onMove(1);
      if (e.key === "ArrowLeft") onMove(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, onMove]);
  const item = GALLERY[index];
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-forest/95 backdrop-blur-md">
      <div className="flex items-center justify-between px-5 py-4 text-cream sm:px-8">
        <p className="eyebrow">
          {String(index + 1).padStart(2, "0")} / {String(GALLERY.length).padStart(2, "0")} — {item.label}
        </p>
        <button onClick={onClose} aria-label="Close gallery" className="glass flex h-11 w-11 items-center justify-center rounded-full">
          <Icon.close className="h-5 w-5" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-8 sm:px-20">
        <img key={item.src} src={item.src} alt={item.label} className="pop max-h-full max-w-full rounded-2xl object-contain shadow-float" />
        <button onClick={() => onMove(-1)} aria-label="Previous photo" className="glass absolute left-3 flex h-12 w-12 items-center justify-center rounded-full text-cream sm:left-6">
          <Icon.chevronLeft className="h-6 w-6" />
        </button>
        <button onClick={() => onMove(1)} aria-label="Next photo" className="glass absolute right-3 flex h-12 w-12 items-center justify-center rounded-full text-cream sm:right-6">
          <Icon.chevronRight className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}

export default function GuestPortal({ params }: { params: Promise<{ token: string }> }) {
  const search = useSearchParams();
  const scrollY = useScrollY();
  const [token, setToken] = useState("");
  const [data, setData] = useState<PortalData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [celebrate, setCelebrate] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueText, setIssueText] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState("");
  const [registering, setRegistering] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatSectionRef = useRef<HTMLElement>(null);
  const deskRef = useRef<HTMLElement>(null);

  const load = useCallback(async (t: string, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/portal/${t}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        if (!silent) setError(json.message || "Could not load this link.");
        return;
      }
      setData(json);
    } catch {
      if (!silent) setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    params.then((p) => {
      setToken(p.token);
      void load(p.token);
    });
  }, [params, load]);

  useEffect(() => {
    if (!token || search.get("paid") !== "1") return;
    const timer = setTimeout(() => {
      setNotice("Payment received. Thank you — your stay has been updated.");
      setCelebrate(true);
      void load(token, true);
      window.history.replaceState(null, "", `/g/${token}`);
    }, 0);
    return () => clearTimeout(timer);
  }, [search, token, load]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  const messageCount = data?.chatMessages.length ?? 0;
  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messageCount, sending]);

  const moveLightbox = useCallback((delta: number) => {
    setLightbox((i) => (i === null ? i : (i + delta + GALLERY.length) % GALLERY.length));
  }, []);
  const closeLightbox = useCallback(() => setLightbox(null), []);

  function nextStep() {
    setStepError("");
    if (step === 0) {
      if (!/^\+?[0-9][0-9 ()-]{6,}$/.test(phone.trim())) {
        setStepError("Please enter your phone number with the country code, for example +32 470 12 34 56.");
        return;
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
        setStepError("Please enter a valid email address.");
        return;
      }
    }
    setStep((s) => Math.min(2, s + 1));
  }

  async function register() {
    if (!data) return;
    setRegistering(true);
    setStepError("");
    try {
      const form = new FormData();
      form.set("phone", phone);
      form.set("email", email);
      if (photo) form.set("idPhoto", photo);
      const res = await fetch(`/api/portal/${token}/register`, { method: "POST", body: form });
      const json = await res.json();
      if (json.checkoutUrl) {
        window.location.assign(json.checkoutUrl);
        return;
      }
      if (json.registered) {
        setNotice("Check-in complete — thank you!");
        setCelebrate(true);
        await load(token, true);
        return;
      }
      setStepError(json.message || "We couldn't complete your check-in. Please try again.");
    } catch {
      setStepError("Could not reach the server. Please try again.");
    } finally {
      setRegistering(false);
    }
  }

  async function sendChat(preset?: string) {
    const text = (preset ?? chatInput).trim();
    if (!text || sending) return;
    setSending(true);
    setChatInput("");
    setData((d) => (d ? { ...d, chatMessages: [...d.chatMessages, { id: `tmp-${Date.now()}`, role: "user", text, createdAt: new Date().toISOString() }] } : d));
    try {
      const res = await fetch(`/api/portal/${token}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message || "The concierge is unavailable right now.");
      } else {
        const before = data?.extras.length ?? 0;
        const fresh = await fetch(`/api/portal/${token}`, { cache: "no-store" }).then((r) => r.json());
        setData(fresh);
        if ((fresh.extras?.length ?? 0) > before) setCelebrate(true);
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  }

  function askConcierge(text: string) {
    chatSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    void sendChat(text);
  }

  async function markArrived() {
    const res = await fetch(`/api/portal/${token}/arrived`, { method: "POST" });
    const json = await res.json();
    setNotice(json.message || "Welcome! You're checked in.");
    await load(token, true);
  }

  async function reportIssue() {
    const details = issueText.trim();
    if (!details) return;
    const res = await fetch(`/api/portal/${token}/issue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ details }),
    });
    const json = await res.json();
    setNotice(json.message || "Thanks — we've passed that on to our team.");
    setIssueText("");
    setIssueOpen(false);
    await load(token, true);
  }

  if (loading) {
    return (
      <main className="grain flex min-h-screen flex-col items-center justify-center bg-forest text-cream">
        <Logo tone="light" />
        <div className="mt-8 h-px w-40 overflow-hidden bg-cream/15">
          <div className="grow-x h-full w-full bg-brass" />
        </div>
        <p className="eyebrow mt-5 text-cream/60">Preparing your stay</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="grain flex min-h-screen flex-col items-center justify-center bg-forest px-6 text-center text-cream">
        <Logo tone="light" />
        <h1 className="display mt-10 text-4xl">
          This link has <em>expired.</em>
        </h1>
        <p className="mt-3 max-w-sm text-cream/70">{error || "Please use the check-in button we sent you on WhatsApp."}</p>
      </main>
    );
  }

  const r = data.reservation;
  const firstName = r.guestName.split(" ")[0];
  const nights = data.amounts.nights;
  const target = brusselsInstant(r.checkinDate, r.checkinTime);
  const statusLabel = r.status === "cancelled" ? "Cancelled" : r.arrived ? "Checked in" : r.registered ? "Ready for arrival" : "Check-in required";
  const journey = [
    { label: "Booked", detail: `via ${r.channel}`, done: true },
    { label: "Online check-in", detail: r.registered ? "Complete" : "Two minutes", done: r.registered },
    { label: "Keys released", detail: r.accessReleaseTime ? `${r.accessReleaseTime} on arrival day` : "After check-in", done: r.registered && Boolean(r.accessReleaseTime) },
    { label: "Welcome home", detail: r.arrived ? "Enjoy your stay" : prettyDate(r.checkinDate, { day: "numeric", month: "long" }), done: r.arrived },
  ];
  const journeyDone = journey.filter((j) => j.done).length;
  const ownedExtras = new Set(data.extras.map((e) => e.type));

  return (
    <>
      <Confetti fire={celebrate} />

      {(notice || error) && (
        <div className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4">
          <div
            className={`pop pointer-events-auto flex max-w-lg items-start gap-3 rounded-2xl px-5 py-4 text-sm font-medium shadow-float ${
              error ? "bg-[#7c2d16] text-cream" : "bg-forest text-cream ring-1 ring-brass/50"
            }`}
          >
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${error ? "bg-cream/15" : "bg-brass text-forest"}`}>
              {error ? <Icon.alert className="h-3.5 w-3.5" /> : <Icon.check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <p className="flex-1">{error || notice}</p>
            <button
              onClick={() => {
                setError("");
                setNotice("");
              }}
              aria-label="Dismiss"
              className="opacity-60 hover:opacity-100"
            >
              <Icon.close className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <section className="grain relative flex min-h-[640px] flex-col overflow-hidden bg-forest text-cream sm:min-h-[720px]" style={{ height: "94svh" }}>
        <div className="absolute inset-0" style={{ transform: `translate3d(0, ${Math.min(scrollY, 900) * 0.28}px, 0)` }}>
          <img src={PHOTOS.hero} alt="" className="kenburns h-full w-full object-cover" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-forest/70 via-forest/10 to-forest/95" />

        <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-6 sm:px-10 sm:pt-8">
          <Logo tone="light" />
          <span className="glass flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold">
            <span className={`h-2 w-2 rounded-full ${r.registered ? "bg-emerald-300" : "pulse-ring bg-brass"}`} />
            {statusLabel}
          </span>
        </header>

        <div className="relative z-10 mx-auto mt-auto flex w-full max-w-7xl flex-col gap-8 px-5 pb-28 sm:px-10 sm:pb-36 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow fade-up text-cream/75" style={{ ["--delay" as string]: "150ms" }}>
              Home &amp; Hill · Belgium · {nights} {nights === 1 ? "night" : "nights"}
            </p>
            <h1 className="display mt-4 text-[clamp(64px,13vw,168px)] leading-[0.86]">
              <span className="rise-line">
                <span style={{ ["--delay" as string]: "200ms" }}>{r.property}</span>
              </span>
            </h1>
            <p className="display rise-line mt-3 text-[clamp(22px,3.4vw,40px)] leading-tight text-cream/90">
              <span style={{ ["--delay" as string]: "420ms" }}>
                <em>Welcome, {firstName}.</em> Your home is waiting.
              </span>
            </p>
          </div>
          <div className="fade-up shrink-0" style={{ ["--delay" as string]: "700ms" }}>
            <Countdown target={target} arrived={r.arrived} />
          </div>
        </div>
      </section>

      <main className="paper-texture relative overflow-x-clip">
        <div className="mx-auto w-full max-w-7xl px-5 sm:px-10">
          <Reveal className="relative z-10 -mt-20 sm:-mt-24">
            <div className="ticket-notch flex flex-col overflow-hidden rounded-[28px] bg-cream shadow-float md:flex-row" style={{ ["--notch-x" as string]: "71%" }}>
              <div className="flex-1 p-6 sm:p-9 md:w-[71%] md:flex-none">
                <div className="flex items-center justify-between gap-4">
                  <p className="eyebrow text-muted">Stay pass</p>
                  <p className="eyebrow text-muted">Ref · {r.id.slice(-8).toUpperCase()}</p>
                </div>
                <div className="mt-6 flex items-center gap-4 sm:gap-8">
                  <div>
                    <p className="eyebrow text-clay">Check-in</p>
                    <p className="display mt-1 text-[34px] leading-none sm:text-[52px]">{prettyDate(r.checkinDate, { day: "numeric", month: "short" })}</p>
                    <p className="mt-2 text-sm text-muted">
                      {prettyDate(r.checkinDate, { weekday: "long" })} · from <span className="font-bold text-ink">{r.checkinTime}</span>
                    </p>
                  </div>
                  <div className="flex flex-1 flex-col items-center">
                    <p className="eyebrow text-muted">
                      {nights} {nights === 1 ? "night" : "nights"}
                    </p>
                    <div className="mt-2 flex w-full items-center gap-2">
                      <span className="h-2 w-2 rounded-full border-2 border-ink" />
                      <span className="h-px flex-1 border-t border-dashed border-ink/40" />
                      <Icon.home className="h-5 w-5" />
                      <span className="h-px flex-1 border-t border-dashed border-ink/40" />
                      <span className="h-2 w-2 rounded-full bg-ink" />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="eyebrow text-clay">Check-out</p>
                    <p className="display mt-1 text-[34px] leading-none sm:text-[52px]">{prettyDate(r.checkoutDate, { day: "numeric", month: "short" })}</p>
                    <p className="mt-2 text-sm text-muted">
                      {prettyDate(r.checkoutDate, { weekday: "long" })} · by <span className="font-bold text-ink">{r.checkoutTime}</span>
                    </p>
                  </div>
                </div>
                <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-dashed border-ink/20 pt-6 sm:grid-cols-4">
                  {[
                    ["Guest", r.guestName],
                    ["Party", `${r.guests} ${r.guests === 1 ? "guest" : "guests"}`],
                    ["Home", `${r.property} · ${r.bedrooms} bed`],
                    ["Booked via", r.channel],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="eyebrow text-[10px] text-muted">{k}</dt>
                      <dd className="mt-1 truncate font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex flex-col justify-between gap-6 border-t border-dashed border-ink/25 bg-surface/60 p-6 sm:p-9 md:flex-1 md:border-l md:border-t-0">
                <div>
                  <p className="eyebrow text-muted">Door access</p>
                  <p className="display mt-2 text-3xl leading-tight">
                    {r.arrived ? <em>Active</em> : r.accessReleaseTime ? `Opens ${r.accessReleaseTime}` : <em>Locked</em>}
                  </p>
                  <p className="mt-1.5 text-sm text-muted">
                    {r.arrived
                      ? "You're checked in. Enjoy your stay."
                      : r.accessReleaseTime
                        ? `Released on ${prettyDate(r.checkinDate, { day: "numeric", month: "long" })}.`
                        : "Complete check-in to release your access."}
                  </p>
                </div>
                <Barcode seed={r.id} />
              </div>
            </div>
          </Reveal>

          {!r.registered && (
            <section ref={deskRef} className="scroll-mt-6 pt-16 sm:pt-24">
              <Reveal>
                <div className="grain overflow-hidden rounded-[32px] bg-forest text-cream shadow-float">
                  <div className="grid lg:grid-cols-[1fr_1.1fr]">
                    <div className="relative p-7 sm:p-12">
                      <p className="eyebrow text-brass">Check-in desk</p>
                      <h2 className="display mt-4 text-[clamp(38px,5vw,64px)] leading-[0.95]">
                        Two minutes now, <em>straight to the sofa</em> later.
                      </h2>
                      <p className="mt-5 max-w-md text-cream/70">Finish this before you travel and your door access is released automatically. No queue, no front desk.</p>

                      <dl className="mt-10 space-y-4 border-t border-cream/15 pt-7 text-[15px]">
                        <div className="flex justify-between gap-4">
                          <dt className="text-cream/70">
                            City tourist tax · {r.guests} × {nights} {nights === 1 ? "night" : "nights"}
                          </dt>
                          <dd className="tabular-nums">{eur(data.amounts.touristTax)}</dd>
                        </div>
                        {r.touristTaxCollectedByPlatform && <p className="-mt-2 text-xs text-cream/50">Already collected by {r.channel}.</p>}
                        <div className="flex justify-between gap-4">
                          <dt className="text-cream/70">Security deposit · fully refundable</dt>
                          <dd className="tabular-nums">{eur(data.amounts.deposit)}</dd>
                        </div>
                        <div className="flex items-end justify-between gap-4 border-t border-cream/15 pt-5">
                          <dt className="eyebrow text-brass">Due today</dt>
                          <dd className="display text-5xl tabular-nums">{eur(data.amounts.total)}</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="bg-forest-2/70 p-7 sm:p-12">
                      <div className="flex items-center gap-3">
                        {STEPS.map((label, i) => (
                          <div key={label} className="flex flex-1 items-center gap-3">
                            <button
                              onClick={() => i < step && setStep(i)}
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all duration-500 ${
                                i < step ? "bg-brass text-forest" : i === step ? "bg-cream text-forest ring-4 ring-cream/20" : "border border-cream/25 text-cream/50"
                              }`}
                            >
                              {i < step ? <Icon.check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                            </button>
                            <span className={`hidden text-sm font-semibold sm:block ${i === step ? "text-cream" : "text-cream/45"}`}>{label}</span>
                            {i < STEPS.length - 1 && (
                              <span className="relative h-px flex-1 bg-cream/15">
                                <span className="absolute inset-y-0 left-0 bg-brass transition-all duration-700" style={{ width: i < step ? "100%" : "0%" }} />
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      <div key={step} className="fade-up mt-9 min-h-[300px]">
                        {step === 0 && (
                          <div className="space-y-5">
                            <h3 className="display text-3xl">How can we reach you?</h3>
                            <div>
                              <label htmlFor="phone" className="eyebrow mb-2 block text-cream/60">
                                Phone · WhatsApp
                              </label>
                              <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+32 470 12 34 56" className="field" autoComplete="tel" />
                              <p className="mt-2 text-xs text-cream/50">Include your country code so we can message you about your stay.</p>
                            </div>
                            <div>
                              <label htmlFor="email" className="eyebrow mb-2 block text-cream/60">
                                Email
                              </label>
                              <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="field" autoComplete="email" />
                            </div>
                          </div>
                        )}
                        {step === 1 && (
                          <div>
                            <h3 className="display text-3xl">A quick identity check.</h3>
                            <p className="mt-2 text-sm text-cream/60">Belgian law asks every host to verify their guests. Your photo is encrypted and used only for this stay.</p>
                            <label
                              className={`mt-6 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border border-dashed px-6 py-10 text-center transition ${
                                photo ? "border-brass bg-brass/10" : "border-cream/30 hover:border-cream/70 hover:bg-cream/5"
                              }`}
                            >
                              <span className={`flex h-14 w-14 items-center justify-center rounded-full ${photo ? "bg-brass text-forest" : "bg-cream/10"}`}>
                                {photo ? <Icon.check className="h-6 w-6" strokeWidth={2.6} /> : <Icon.camera className="h-6 w-6" />}
                              </span>
                              <span className="font-semibold">{photo ? photo.name : "Add a photo of your passport or ID card"}</span>
                              <span className="text-xs text-cream/50">{photo ? "Tap to choose a different photo" : "JPG or PNG, up to 10 MB"}</span>
                              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="sr-only" />
                            </label>
                          </div>
                        )}
                        {step === 2 && (
                          <div>
                            <h3 className="display text-3xl">Everything look right?</h3>
                            <dl className="mt-6 divide-y divide-cream/10 rounded-3xl border border-cream/15 text-sm">
                              {[
                                ["Phone", phone],
                                ["Email", email],
                                ["Identity", photo ? photo.name : "Not added yet"],
                                ["Stay", `${r.property} · ${prettyDate(r.checkinDate, { day: "numeric", month: "short" })} – ${prettyDate(r.checkoutDate, { day: "numeric", month: "short" })}`],
                              ].map(([k, v]) => (
                                <div key={k} className="flex justify-between gap-4 px-5 py-3.5">
                                  <dt className="text-cream/55">{k}</dt>
                                  <dd className="min-w-0 truncate font-semibold">{v}</dd>
                                </div>
                              ))}
                            </dl>
                            <p className="mt-5 flex items-center gap-2 text-xs text-cream/55">
                              <Icon.lock className="h-3.5 w-3.5" />
                              {data.config.mollie ? "Secure payment handled by Mollie." : "Demo payment — no card needed and nothing is charged."}
                            </p>
                          </div>
                        )}
                      </div>

                      {stepError && <p className="pop mt-2 rounded-2xl bg-[#7c2d16] px-4 py-3 text-sm">{stepError}</p>}

                      <div className="mt-6 flex items-center gap-3">
                        {step > 0 && (
                          <button onClick={() => setStep((s) => s - 1)} className="rounded-full border border-cream/25 px-6 py-4 text-sm font-semibold transition hover:bg-cream/10">
                            Back
                          </button>
                        )}
                        {step < 2 ? (
                          <button onClick={nextStep} className="group flex flex-1 items-center justify-center gap-2 rounded-full bg-cream px-6 py-4 font-semibold text-forest transition hover:bg-white">
                            Continue
                            <Icon.arrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                          </button>
                        ) : (
                          <button
                            onClick={() => void register()}
                            disabled={registering}
                            className="group relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-full bg-clay px-6 py-4 font-semibold text-cream transition hover:bg-clay-dark disabled:opacity-70"
                          >
                            <span className="absolute inset-y-0 w-1/3 bg-white/25 blur-md" style={{ animation: "sheen 2.6s ease-in-out infinite" }} />
                            <span className="relative">{registering ? "Processing…" : `Confirm and pay ${eur(data.amounts.total)}`}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            </section>
          )}

          <section className="pt-20 sm:pt-28">
            <Reveal>
              <p className="eyebrow text-clay">Your journey</p>
              <h2 className="display mt-3 max-w-2xl text-[clamp(34px,4.6vw,58px)] leading-[1.02]">
                From booking to <em>front door</em>, in four steps.
              </h2>
            </Reveal>
            <Reveal delay={120}>
              <div className="relative mt-12">
                <div className="absolute left-[15px] top-0 h-full w-px bg-line md:hidden" />
                <div className="absolute left-[15px] top-0 w-px bg-brand transition-all duration-1000 md:hidden" style={{ height: `${(journeyDone - 1) * 27}%` }} />
                <div className="absolute left-0 top-[15px] hidden h-px w-full bg-line md:block" />
                <div className="absolute left-0 top-[15px] hidden h-px bg-brand transition-all duration-1000 md:block" style={{ width: `${(journeyDone - 1) * 25}%` }} />
                <ol className="relative grid gap-9 md:grid-cols-4 md:gap-6">
                  {journey.map((j, i) => (
                    <li key={j.label} className="flex gap-5 md:block">
                      <span
                        className={`relative flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          j.done ? "border-brand bg-brand text-cream" : "border-line bg-paper text-muted"
                        } ${!j.done && journey[i - 1]?.done ? "pulse-ring border-brass" : ""}`}
                      >
                        {j.done ? <Icon.check className="h-4 w-4" strokeWidth={3} /> : i + 1}
                      </span>
                      <div className="md:mt-5">
                        <p className="display text-2xl">{j.label}</p>
                        <p className="mt-1 text-sm text-muted">{j.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </Reveal>
          </section>

          <section className="pt-20 sm:pt-28">
            <Reveal>
              <div className="flex items-end justify-between gap-6">
                <div>
                  <p className="eyebrow text-clay">Inside {r.property}</p>
                  <h2 className="display mt-3 text-[clamp(34px,4.6vw,58px)] leading-[1.02]">
                    A place to <em>land softly.</em>
                  </h2>
                </div>
                <button onClick={() => setLightbox(0)} className="hidden shrink-0 items-center gap-2 rounded-full border border-ink px-5 py-3 text-sm font-semibold transition hover:bg-ink hover:text-cream sm:flex">
                  <Icon.grid className="h-4 w-4" />
                  View all photos
                </button>
              </div>
            </Reveal>
            <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 md:grid-rows-2">
              {GALLERY.map((g, i) => (
                <Reveal key={g.src} delay={i * 90} className={i === 0 ? "col-span-2 md:row-span-2" : ""}>
                  <button
                    onClick={() => setLightbox(i)}
                    className={`group relative block w-full overflow-hidden rounded-3xl ${i === 0 ? "aspect-[4/3] md:aspect-auto md:h-full" : "aspect-square md:aspect-[4/3]"}`}
                  >
                    <img src={g.src} alt={g.label} loading="lazy" className="h-full w-full object-cover transition duration-[1200ms] ease-out group-hover:scale-110" />
                    <span className="absolute inset-0 bg-gradient-to-t from-forest/70 via-transparent to-transparent opacity-0 transition duration-500 group-hover:opacity-100" />
                    <span className="eyebrow absolute bottom-4 left-4 translate-y-3 text-cream opacity-0 transition duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                      {String(i + 1).padStart(2, "0")} — {g.label}
                    </span>
                  </button>
                </Reveal>
              ))}
            </div>
          </section>

          {r.registered && (
            <section className="pt-20 sm:pt-28">
              <Reveal>
                <p className="eyebrow text-clay">Make it yours</p>
                <h2 className="display mt-3 max-w-2xl text-[clamp(34px,4.6vw,58px)] leading-[1.02]">
                  Small things that <em>change a trip.</em>
                </h2>
              </Reveal>
              <div className="no-scrollbar -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 sm:-mx-10 sm:px-10 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
                {EXTRAS.map((x, i) => {
                  const owned = ownedExtras.has(x.type);
                  return (
                    <Reveal key={x.type} delay={i * 90} className="w-[78%] shrink-0 snap-center sm:w-[46%] lg:w-auto">
                      <article className="group relative flex h-[420px] flex-col justify-end overflow-hidden rounded-[28px] text-cream">
                        <img src={x.photo} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-[1400ms] ease-out group-hover:scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/45 to-transparent" />
                        <div className="absolute left-4 top-4 flex items-center gap-2">
                          <span className="glass flex h-10 w-10 items-center justify-center rounded-full">
                            <x.icon className="h-5 w-5" />
                          </span>
                          {owned && <span className="rounded-full bg-brass px-3 py-1.5 text-[11px] font-bold text-forest">Added to your stay</span>}
                        </div>
                        <div className="relative p-6">
                          <p className="eyebrow text-brass">{x.kicker}</p>
                          <h3 className="display mt-2 text-[28px] leading-none">{x.title}</h3>
                          <p className="mt-2 text-sm text-cream/75">{x.text}</p>
                          <button
                            onClick={() => askConcierge(x.ask)}
                            disabled={sending}
                            className="mt-5 flex w-full items-center justify-between rounded-full bg-cream px-5 py-3 text-sm font-semibold text-forest transition hover:bg-white disabled:opacity-60"
                          >
                            {owned ? "Ask about another" : "Ask the concierge"}
                            <Icon.arrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                          </button>
                        </div>
                      </article>
                    </Reveal>
                  );
                })}
              </div>
            </section>
          )}

          {r.registered && (
            <section ref={chatSectionRef} className="scroll-mt-6 pt-20 sm:pt-28">
              <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-8">
                <Reveal className="min-w-0">
                  <div className="space-y-6">
                    <Tilt>
                      <div className="grain relative aspect-[1.586] overflow-hidden rounded-[26px] bg-gradient-to-br from-forest-2 via-forest to-black p-6 text-cream shadow-float">
                        <div
                          className="absolute inset-0 opacity-70"
                          style={{ background: "radial-gradient(420px circle at var(--gx, 30%) var(--gy, 20%), rgba(201,166,107,0.38), transparent 60%)" }}
                        />
                        <div className="flex h-full flex-col justify-between">
                          <div className="flex items-start justify-between">
                            <Logo tone="light" compact />
                            <p className="eyebrow text-cream/60">Digital key</p>
                          </div>
                          <div>
                            <div className="mb-4 flex h-9 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-[#e8cfa0] to-[#a9843f]">
                              <div className="grid h-5 w-8 grid-cols-3 gap-px opacity-50">
                                {Array.from({ length: 6 }, (_, i) => (
                                  <span key={i} className="border border-forest/60" />
                                ))}
                              </div>
                            </div>
                            <p className="display text-3xl leading-none">{r.property}</p>
                            <div className="mt-3 flex items-end justify-between gap-3">
                              <p className="text-sm text-cream/70">{r.guestName}</p>
                              <p className="eyebrow flex items-center gap-2 text-brass">
                                <span className={`h-1.5 w-1.5 rounded-full ${r.arrived ? "bg-emerald-300" : "pulse-ring bg-brass"}`} />
                                {r.arrived ? "Active" : r.accessReleaseTime ? `Opens ${r.accessReleaseTime}` : "Pending"}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Tilt>

                    <div className="rounded-[28px] border border-line bg-cream p-6">
                      <dl className="space-y-3 text-[15px]">
                        <div className="flex justify-between gap-3">
                          <dt className="text-muted">Tourist tax &amp; deposit</dt>
                          <dd className="flex items-center gap-1.5 font-semibold text-brand">
                            <Icon.check className="h-4 w-4" strokeWidth={2.6} />
                            Paid
                          </dd>
                        </div>
                        {data.extras.map((e, i) => (
                          <div key={i} className="flex justify-between gap-3">
                            <dt className="text-muted">{extraLabel(e.type)}</dt>
                            <dd className="font-semibold tabular-nums">{eur(e.amount)}</dd>
                          </div>
                        ))}
                        {data.tasks[0] && (
                          <div className="flex justify-between gap-3">
                            <dt className="text-muted">Home ready by</dt>
                            <dd className="font-semibold">{data.tasks[0].readyBy}</dd>
                          </div>
                        )}
                      </dl>

                      {data.holds.length > 0 && (
                        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-[#f3e2bf] p-4 text-sm text-[#6b4a12]">
                          <Icon.clock className="mt-0.5 h-5 w-5 shrink-0" />
                          <p>
                            <span className="font-bold">
                              {extraLabel(data.holds[0].extraType)}
                              {/^\d{2}:\d{2}$/.test(data.holds[0].slot) ? ` ${data.holds[0].slot}` : ""} · {eur(data.holds[0].amount)}
                            </span>{" "}
                            is held for you until {new Date(data.holds[0].expiresAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.
                          </p>
                        </div>
                      )}

                      {!r.arrived && (
                        <button onClick={() => void markArrived()} className="mt-6 w-full rounded-full bg-brand px-6 py-4 font-semibold text-cream transition hover:bg-brand-dark active:scale-[0.99]">
                          I&apos;ve arrived
                        </button>
                      )}
                      <button onClick={() => setIssueOpen((v) => !v)} className="mt-3 w-full rounded-full border border-ink/25 px-6 py-3.5 text-sm font-semibold transition hover:border-ink">
                        Something not right? Tell us
                      </button>
                      {issueOpen && (
                        <div className="fade-up mt-4 space-y-3">
                          <textarea
                            value={issueText}
                            onChange={(e) => setIssueText(e.target.value)}
                            placeholder="For example: the heating isn't working."
                            rows={3}
                            className="field-light resize-none"
                          />
                          <button
                            onClick={() => void reportIssue()}
                            disabled={!issueText.trim()}
                            className="w-full rounded-full bg-clay px-6 py-3.5 text-sm font-semibold text-cream transition hover:bg-clay-dark disabled:opacity-50"
                          >
                            Send to our team
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </Reveal>

                <Reveal delay={120} className="min-w-0">
                  <div className="grain flex h-[680px] flex-col overflow-hidden rounded-[32px] bg-forest text-cream shadow-float">
                    <div className="flex items-center justify-between gap-3 border-b border-cream/10 px-6 py-5">
                      <div className="flex items-center gap-3.5">
                        <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#e8cfa0] to-[#a9843f] text-forest">
                          <Icon.sparkle className="h-5 w-5" />
                          <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-forest bg-emerald-400" />
                        </span>
                        <div>
                          <p className="display text-2xl leading-none">Your concierge</p>
                          <p className="mt-1.5 text-xs text-cream/55">Online now · replies in seconds</p>
                        </div>
                      </div>
                      <p className="eyebrow hidden text-cream/40 sm:block">24 / 7</p>
                    </div>

                    <div ref={chatScrollRef} className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-6 sm:px-6">
                      {data.chatMessages.length === 0 && (
                        <div className="flex justify-start">
                          <div className="max-w-[85%] rounded-3xl rounded-bl-lg bg-cream/10 px-4 py-3 text-[15px] leading-relaxed">
                            Hi {firstName}, welcome to Home &amp; Hill. What time do you expect to arrive? Check-in is from {r.checkinTime}, but earlier may be possible.
                          </div>
                        </div>
                      )}
                      {data.chatMessages.map((m) => {
                        const own = m.role === "user";
                        return (
                          <div key={m.id} className={`fade-up flex ${own ? "justify-end" : "justify-start"}`}>
                            <div
                              className={`max-w-[85%] whitespace-pre-wrap break-words px-4 py-3 text-[15px] leading-relaxed ${
                                own ? "rounded-3xl rounded-br-lg bg-cream text-forest" : "rounded-3xl rounded-bl-lg bg-cream/10 text-cream"
                              }`}
                            >
                              {renderMessage(m.text)}
                            </div>
                          </div>
                        );
                      })}
                      {sending && (
                        <div className="flex justify-start">
                          <div className="flex items-center gap-1.5 rounded-3xl rounded-bl-lg bg-cream/10 px-4 py-4">
                            {[0, 1, 2].map((i) => (
                              <span key={i} className="typing-dot h-2 w-2 rounded-full bg-brass" style={{ animationDelay: `${i * 0.15}s` }} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-cream/10 px-4 pb-5 pt-4 sm:px-6">
                      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-3">
                        {EXTRAS.map((x) => (
                          <button
                            key={x.type}
                            onClick={() => void sendChat(x.ask)}
                            disabled={sending}
                            className="flex shrink-0 items-center gap-2 rounded-full border border-cream/20 px-4 py-2 text-[13px] font-semibold transition hover:border-brass hover:text-brass disabled:opacity-50"
                          >
                            <x.icon className="h-4 w-4" />
                            {extraLabel(x.type)}
                          </button>
                        ))}
                      </div>
                      <form
                        className="flex items-center gap-2 rounded-full bg-cream/10 py-1.5 pl-5 pr-1.5 ring-1 ring-cream/15 transition focus-within:ring-brass"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void sendChat();
                        }}
                      >
                        <input
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          placeholder="Ask for anything…"
                          className="min-w-0 flex-1 bg-transparent text-[15px] text-cream outline-none placeholder:text-cream/40"
                        />
                        <button
                          type="submit"
                          disabled={sending || !chatInput.trim()}
                          aria-label="Send"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brass text-forest transition hover:bg-[#e0bd80] disabled:bg-cream/15 disabled:text-cream/40"
                        >
                          <Icon.send className="h-5 w-5" strokeWidth={2.4} />
                        </button>
                      </form>
                    </div>
                  </div>
                </Reveal>
              </div>
            </section>
          )}
        </div>

        <footer className="grain mt-24 bg-forest text-cream sm:mt-32">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-5 py-14 sm:px-10 md:flex-row md:items-end md:justify-between">
            <div>
              <Logo tone="light" />
              <p className="display mt-6 max-w-md text-3xl leading-tight">
                Questions before you arrive? <em>We&apos;re one message away.</em>
              </p>
            </div>
            <a href="https://wa.me/32460201874" target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 rounded-full border border-cream/25 py-3 pl-6 pr-3 transition hover:border-brass">
              <span>
                <span className="eyebrow block text-cream/55">WhatsApp</span>
                <span className="font-semibold">+32 460 20 18 74</span>
              </span>
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brass text-forest transition group-hover:rotate-[-35deg]">
                <Icon.arrowRight className="h-5 w-5" />
              </span>
            </a>
          </div>
        </footer>
      </main>

      {!r.registered && r.status !== "cancelled" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-cream/10 bg-forest/95 px-5 py-3 backdrop-blur-md lg:hidden">
          <button onClick={() => deskRef.current?.scrollIntoView({ behavior: "smooth" })} className="flex w-full items-center justify-between rounded-full bg-clay px-6 py-3.5 font-semibold text-cream">
            Complete check-in
            <span className="tabular-nums">{eur(data.amounts.total)}</span>
          </button>
        </div>
      )}

      {lightbox !== null && <Lightbox index={lightbox} onClose={closeLightbox} onMove={moveLightbox} />}
    </>
  );
}
