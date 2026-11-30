"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar, Icon, prettyDate } from "@/components/brand";

interface ConversationRow {
  phone: string;
  paused: boolean;
  role: string;
  lastMessage: { body: string; direction: string; at: string; status: string } | null;
  lastInboundAt: string | null;
  reservation: { id: string; guestName: string; property: string; checkinDate: string } | null;
}

interface ThreadMessage {
  id: string;
  direction: string;
  body: string;
  channel: string;
  status: string;
  createdAt: string;
}

interface Thread {
  phone: string;
  paused: boolean;
  role: string;
  messages: ThreadMessage[];
  reservation: { guestName: string; property: string; checkinDate: string; checkoutDate: string } | null;
}

const SEEN_KEY = "hh_inbox_seen";
const POLL_MS = 3000;

function readSeen(): Record<string, string> | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : null;
  } catch {
    return null;
  }
}

function writeSeen(seen: Record<string, string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {}
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function listTimeLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return timeLabel(iso);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" });
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Today";
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function displayName(c: { phone: string; reservation: { guestName: string } | null }) {
  return c.reservation?.guestName || c.phone;
}

function Ticks({ status }: { status: string }) {
  if (status === "sending") return <span className="opacity-70">Sending…</span>;
  if (status === "failed") return <span className="font-bold text-red-300">Not delivered</span>;
  if (status === "read") return <span className="font-semibold text-emerald-200">Read</span>;
  if (status === "delivered") return <span className="opacity-80">Delivered</span>;
  return <span className="opacity-80">Sent</span>;
}

export default function InboxPanel() {
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [activePhone, setActivePhone] = useState("");
  const [thread, setThread] = useState<Thread | null>(null);
  const [pending, setPending] = useState<ThreadMessage[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sendError, setSendError] = useState("");
  const [seen, setSeen] = useState<Record<string, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const lastMessageId = useRef("");
  const activePhoneRef = useRef("");

  const loadList = useCallback(async () => {
    const res = await fetch("/api/admin/inbox", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return;
    const json = (await res.json()) as { conversations: ConversationRow[] };
    const list = json.conversations || [];
    setConversations(list);
    setLoaded(true);
    setSeen((current) => {
      if (Object.keys(current).length > 0) return current;
      const stored = readSeen();
      if (stored) return stored;
      const initial: Record<string, string> = {};
      for (const c of list) if (c.lastInboundAt) initial[c.phone] = c.lastInboundAt;
      writeSeen(initial);
      return initial;
    });
  }, []);

  const loadThread = useCallback(async (phone: string) => {
    const res = await fetch(`/api/admin/inbox?phone=${encodeURIComponent(phone)}`, { cache: "no-store" }).catch(() => null);
    if (!res?.ok || activePhoneRef.current !== phone) return;
    const json = (await res.json()) as Thread;
    setThread(json);
    const latestInbound = [...json.messages].reverse().find((m) => m.direction === "in");
    if (latestInbound) {
      setSeen((current) => {
        if (current[phone] && current[phone] >= latestInbound.createdAt) return current;
        const next = { ...current, [phone]: latestInbound.createdAt };
        writeSeen(next);
        return next;
      });
    }
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        await loadList();
        if (activePhoneRef.current) await loadThread(activePhoneRef.current);
      }
      if (!stopped) timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [loadList, loadThread]);

  const messages = useMemo(
    () => (thread && thread.phone === activePhone ? [...thread.messages, ...pending] : pending),
    [thread, activePhone, pending],
  );

  useEffect(() => {
    const el = scrollRef.current;
    const last = messages[messages.length - 1];
    if (!el || !last || last.id === lastMessageId.current) return;
    lastMessageId.current = last.id;
    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function openConversation(phone: string) {
    activePhoneRef.current = phone;
    stickToBottom.current = true;
    lastMessageId.current = "";
    setActivePhone(phone);
    setThread(null);
    setPending([]);
    setSendError("");
    void loadThread(phone);
  }

  function onScroll() {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function sendReply() {
    const text = replyText.trim();
    const phone = activePhone;
    if (!text || !phone) return;
    const temp: ThreadMessage = { id: `tmp-${Date.now()}`, direction: "out", body: text, channel: "whatsapp", status: "sending", createdAt: new Date().toISOString() };
    setReplyText("");
    setSendError("");
    stickToBottom.current = true;
    setPending((p) => [...p, temp]);
    const res = await fetch("/api/admin/inbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, body: text }),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as { sent?: boolean; message?: string }) : {};
    if (!json.sent) {
      setPending((p) => p.map((m) => (m.id === temp.id ? { ...m, status: "failed" } : m)));
      setSendError(json.message || "Could not send the message.");
      return;
    }
    await loadThread(phone);
    setPending((p) => p.filter((m) => m.id !== temp.id));
    void loadList();
  }

  async function togglePause(paused: boolean) {
    if (!activePhone) return;
    await fetch("/api/admin/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: activePhone, paused }),
    });
    await loadThread(activePhone);
    void loadList();
  }

  const active = conversations.find((c) => c.phone === activePhone) || null;
  const activeName = active ? displayName(active) : activePhone;

  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-cream shadow-soft">
      <div className="grid h-[calc(100vh-260px)] min-h-[520px] md:grid-cols-[360px_1fr]">
        <aside className={`flex min-h-0 flex-col border-r border-hairline ${activePhone ? "hidden md:flex" : "flex"}`}>
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <h3 className="text-lg font-bold tracking-tight">Messages</h3>
            <span className="flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-dark">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
              Live
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {conversations.map((c) => {
              const name = displayName(c);
              const unread = Boolean(c.lastInboundAt && c.phone !== activePhone && (!seen[c.phone] || seen[c.phone] < c.lastInboundAt));
              return (
                <button
                  key={c.phone}
                  onClick={() => openConversation(c.phone)}
                  className={`flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-surface ${c.phone === activePhone ? "bg-surface" : ""}`}
                >
                  <Avatar name={name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate ${unread ? "font-bold" : "font-semibold"}`}>{name}</span>
                      {c.lastMessage && (
                        <span className={`shrink-0 text-[11px] ${unread ? "font-bold text-brand" : "text-muted"}`}>
                          {listTimeLabel(c.lastMessage.at)}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className={`truncate text-sm ${unread ? "font-semibold text-ink" : "text-muted"}`}>
                        {c.lastMessage ? `${c.lastMessage.direction === "out" ? "You: " : ""}${c.lastMessage.body.replace(/\s+/g, " ")}` : "No messages yet"}
                      </span>
                      {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />}
                    </span>
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {c.role !== "guest" && <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{c.role}</span>}
                      {c.reservation && <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">{c.reservation.property}</span>}
                      {c.paused && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">AI paused</span>}
                    </span>
                  </span>
                </button>
              );
            })}
            {loaded && conversations.length === 0 && (
              <p className="px-5 py-8 text-sm text-muted">No messages yet. Guests appear here as soon as they write to your WhatsApp number.</p>
            )}
          </div>
        </aside>

        <div className={`min-h-0 flex-col ${activePhone ? "flex" : "hidden md:flex"}`}>
          {!activePhone ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-surface p-6 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream shadow-soft">
                <Icon.chat className="h-6 w-6" />
              </span>
              <p className="mt-4 font-bold tracking-tight">Select a conversation</p>
              <p className="mt-1 text-sm text-muted">New messages appear here automatically.</p>
            </div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-hairline px-5 py-3.5">
                <button onClick={() => { activePhoneRef.current = ""; setActivePhone(""); }} className="text-lg text-muted md:hidden" aria-label="Back to chats">
                  ←
                </button>
                <Avatar name={activeName} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold tracking-tight">{activeName}</p>
                  <p className="truncate text-xs text-muted">
                    {activePhone}
                    {thread?.reservation ? ` · ${thread.reservation.property} · ${prettyDate(thread.reservation.checkinDate, { day: "numeric", month: "short" })} – ${prettyDate(thread.reservation.checkoutDate, { day: "numeric", month: "short" })}` : ""}
                    {thread && thread.role !== "guest" ? ` · ${thread.role}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => void togglePause(!thread?.paused)}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                    thread?.paused ? "bg-amber-100 text-amber-900" : "border border-line hover:border-ink"
                  }`}
                >
                  {thread?.paused ? "AI paused · Resume" : "Pause AI"}
                </button>
              </header>

              <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-cream px-4 py-5 sm:px-6">
                {!thread && <p className="text-center text-sm text-muted">Loading…</p>}
                {messages.map((m, i) => {
                  const showDay = i === 0 || dayLabel(messages[i - 1].createdAt) !== dayLabel(m.createdAt);
                  const out = m.direction === "out";
                  return (
                    <div key={m.id}>
                      {showDay && (
                        <div className="my-4 flex justify-center">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{dayLabel(m.createdAt)}</span>
                        </div>
                      )}
                      <div className={`mb-2 flex ${out ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[78%] px-4 py-2.5 text-[15px] leading-relaxed ${out ? "rounded-3xl rounded-br-lg bg-brand text-white" : "rounded-3xl rounded-bl-lg bg-surface text-ink"}`}>
                          <p className="whitespace-pre-wrap break-words">{m.body}</p>
                          <p className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] ${out ? "text-white/80" : "text-muted"}`}>
                            {m.channel === "sms" && <span>SMS ·</span>}
                            {timeLabel(m.createdAt)}
                            {out && <span>·</span>}
                            {out && <Ticks status={m.status} />}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                className="flex items-center gap-2 border-t border-hairline px-4 py-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendReply();
                }}
              >
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a message"
                  className="min-w-0 flex-1 rounded-full border border-line bg-cream px-5 py-3 text-[15px] outline-none transition focus:border-ink focus:shadow-[0_0_0_1px_#222]"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  aria-label="Send"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-dark disabled:bg-line"
                >
                  <Icon.send className="h-5 w-5" strokeWidth={2.4} />
                </button>
              </form>
              {sendError && <p className="bg-red-50 px-4 py-2 text-xs text-red-700">{sendError}</p>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
