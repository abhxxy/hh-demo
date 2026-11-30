"use client";

import { use, useEffect, useRef, useState } from "react";
import { Icon, Logo } from "@/components/brand";

export default function ProcessPayment({ params }: { params: Promise<{ token: string; paymentId: string }> }) {
  const { token, paymentId } = use(params);
  const [message, setMessage] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fetch(`/api/portal/${token}/pay/${paymentId}`, { method: "POST" })
      .then(async (res) => {
        const json = await res.json();
        if (json.paid) {
          window.location.replace(`/g/${token}?paid=1`);
          return;
        }
        if (json.alreadyProcessed) {
          window.location.replace(`/g/${token}`);
          return;
        }
        setMessage(json.message || "The payment could not be completed.");
      })
      .catch(() => setMessage("Could not reach the server."));
  }, [token, paymentId]);

  return (
    <main className="grain flex min-h-screen flex-1 flex-col items-center justify-center bg-forest px-6 py-16 text-center text-cream">
      <Logo tone="light" />
      {message ? (
        <div className="fade-up mt-12 max-w-sm">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#7c2d16]">
            <Icon.alert className="h-7 w-7" />
          </span>
          <h1 className="display mt-7 text-4xl">
            Payment <em>not completed.</em>
          </h1>
          <p className="mt-3 text-cream/70">{message}</p>
          <a href={`/g/${token}`} className="mt-8 inline-flex items-center gap-2 rounded-full bg-cream px-7 py-4 font-semibold text-forest transition hover:bg-white">
            Back to your stay
            <Icon.arrowRight className="h-4 w-4" />
          </a>
        </div>
      ) : (
        <div className="fade-up mt-12 max-w-sm">
          <span className="relative mx-auto flex h-24 w-24 items-center justify-center">
            <span className="absolute inset-0 animate-spin rounded-full border border-cream/15 border-t-brass" style={{ animationDuration: "1.1s" }} />
            <span className="absolute inset-3 animate-spin rounded-full border border-cream/10 border-b-clay" style={{ animationDuration: "1.7s", animationDirection: "reverse" }} />
            <Icon.lock className="h-6 w-6 text-brass" />
          </span>
          <h1 className="display mt-8 text-4xl">
            Securing your <em>payment.</em>
          </h1>
          <p className="mt-3 text-cream/70">This only takes a moment. Please keep this page open.</p>
          <p className="eyebrow mt-8 text-cream/40">Encrypted checkout</p>
        </div>
      )}
    </main>
  );
}
