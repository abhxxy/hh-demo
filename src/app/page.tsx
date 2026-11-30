import Link from "next/link";
import { Icon, Logo, PHOTOS } from "@/components/brand";
import { Reveal } from "@/components/motion";

export const dynamic = "force-dynamic";

const CHAPTERS = [
  {
    no: "01",
    title: "A welcome on WhatsApp",
    text: "Each guest is greeted by name with a single button to begin. Nothing to download, nothing to remember.",
    photo: PHOTOS.corner,
  },
  {
    no: "02",
    title: "Check-in before they travel",
    text: "Contact details, ID and the tourist tax and deposit, handled in two minutes from the sofa at home.",
    photo: PHOTOS.bedroom,
  },
  {
    no: "03",
    title: "A concierge that never sleeps",
    text: "Early arrivals, breakfast, late departures and upgrades, priced live, paid instantly and passed straight to housekeeping.",
    photo: PHOTOS.breakfast,
  },
];

export default function Home() {
  return (
    <>
      <section className="grain relative flex min-h-[680px] flex-col overflow-hidden bg-forest text-cream" style={{ height: "100svh" }}>
        <img src={PHOTOS.hero} alt="" className="kenburns absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-forest/75 via-forest/20 to-forest/95" />

        <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 pt-6 sm:px-10 sm:pt-8">
          <Logo tone="light" />
          <Link href="/admin" className="glass rounded-full px-5 py-2.5 text-sm font-semibold transition hover:bg-cream/20">
            Staff dashboard
          </Link>
        </header>

        <div className="relative z-10 mx-auto mt-auto w-full max-w-7xl px-5 pb-14 sm:px-10 sm:pb-20">
          <p className="eyebrow fade-up text-cream/75">Short-stay apartments · Belgium</p>
          <h1 className="display mt-5 text-[clamp(56px,11vw,150px)] leading-[0.88]">
            <span className="rise-line">
              <span style={{ ["--delay" as string]: "150ms" }}>Arrive like you</span>
            </span>
            <span className="rise-line">
              <span style={{ ["--delay" as string]: "320ms" }}>
                <em>already live here.</em>
              </span>
            </span>
          </h1>
          <div className="fade-up mt-10 flex flex-col gap-5 sm:flex-row sm:items-center" style={{ ["--delay" as string]: "700ms" }}>
            <a
              href="https://wa.me/32460201874?text=demo"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-6 rounded-full bg-cream py-2.5 pl-7 pr-2.5 text-forest transition hover:bg-white"
            >
              <span>
                <span className="eyebrow block text-[10px] text-muted">Try it as a guest</span>
                <span className="font-bold">Send “demo” on WhatsApp</span>
              </span>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-clay text-cream transition group-hover:rotate-[-35deg]">
                <Icon.arrowRight className="h-5 w-5" />
              </span>
            </a>
            <p className="max-w-xs text-sm text-cream/70">Message +32 460 20 18 74 and receive your personal check-in button in seconds.</p>
          </div>
        </div>
      </section>

      <main className="paper-texture">
        <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-10 sm:py-32">
          <Reveal>
            <p className="eyebrow text-clay">How a stay unfolds</p>
            <h2 className="display mt-4 max-w-3xl text-[clamp(38px,5.4vw,76px)] leading-[0.98]">
              The front desk, <em>reimagined</em> as a conversation.
            </h2>
          </Reveal>

          <div className="mt-16 space-y-20 sm:mt-24 sm:space-y-32">
            {CHAPTERS.map((c, i) => (
              <Reveal key={c.no}>
                <article className={`grid items-center gap-8 md:grid-cols-2 md:gap-16 ${i % 2 === 1 ? "md:[&>*:first-child]:order-2" : ""}`}>
                  <div className="group relative aspect-[4/3] overflow-hidden rounded-[32px] shadow-float">
                    <img src={c.photo} alt="" loading="lazy" className="h-full w-full object-cover transition duration-[1600ms] ease-out group-hover:scale-110" />
                    <span className="display absolute left-6 top-4 text-[90px] leading-none text-cream mix-blend-overlay">{c.no}</span>
                  </div>
                  <div>
                    <p className="eyebrow text-muted">Chapter {c.no}</p>
                    <h3 className="display mt-4 text-[clamp(32px,4vw,54px)] leading-none">{c.title}</h3>
                    <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">{c.text}</p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>

        <footer className="grain bg-forest text-cream">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-12 sm:px-10 md:flex-row md:items-center md:justify-between">
            <Logo tone="light" />
            <p className="eyebrow text-cream/50">Demo environment · simulated payments · Europe/Brussels</p>
          </div>
        </footer>
      </main>
    </>
  );
}
