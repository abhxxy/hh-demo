"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, Logo, PHOTOS } from "@/components/brand";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/login")
      .then((r) => r.json())
      .then((j) => {
        if (!j.configured) router.push("/admin");
      })
      .catch(() => {});
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (res.ok) {
        router.push("/admin");
        router.refresh();
      } else {
        setError(json.message || "Login failed.");
      }
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen flex-1 lg:grid-cols-2">
      <div className="grain relative hidden overflow-hidden bg-forest text-cream lg:block">
        <img src={PHOTOS.lounge} alt="" className="kenburns absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/40 to-forest/60" />
        <div className="relative z-10 flex h-full flex-col justify-between p-12">
          <Logo tone="light" />
          <div>
            <p className="eyebrow text-brass">Back of house</p>
            <p className="display mt-4 max-w-md text-6xl leading-[0.95]">
              Every stay, <em>beautifully run.</em>
            </p>
          </div>
        </div>
      </div>
      <div className="paper-texture flex flex-col items-center justify-center px-6 py-16">
        <div className="fade-up w-full max-w-sm">
          <div className="lg:hidden">
            <Logo />
          </div>
          <p className="eyebrow mt-10 text-clay lg:mt-0">Staff access</p>
          <h1 className="display mt-3 text-5xl">
            Welcome <em>back.</em>
          </h1>
          <form onSubmit={submit} className="mt-9 space-y-4">
            <div>
              <label htmlFor="password" className="eyebrow mb-2 block text-muted">
                Password
              </label>
              <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="field-light" />
            </div>
            {error && <p className="pop rounded-2xl bg-[#f3d5cb] px-4 py-3 text-sm font-medium text-[#8a2f16]">{error}</p>}
            <button type="submit" disabled={busy} className="group flex w-full items-center justify-center gap-2 rounded-full bg-brand px-6 py-4 font-semibold text-cream transition hover:bg-brand-dark disabled:opacity-60">
              {busy ? "Signing in…" : "Enter the dashboard"}
              <Icon.arrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
