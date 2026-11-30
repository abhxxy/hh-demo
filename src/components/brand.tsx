import type { ReactNode, SVGProps } from "react";

export function Logo({ tone = "dark", compact = false }: { tone?: "dark" | "light"; compact?: boolean }) {
  const color = tone === "light" ? "text-cream" : "text-brand-dark";
  return (
    <span className={`inline-flex items-center gap-2.5 ${color}`}>
      <svg viewBox="0 0 40 40" className="h-9 w-9" fill="none" aria-hidden="true">
        <circle cx="20" cy="20" r="19" stroke="currentColor" strokeWidth="1.200" opacity="0.5" />
        <path d="M7 27c4-6.500 8.500-9.500 13-9.500S29 20.500 33 27" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" />
        <path d="M14.500 17.500 20 12l5.500 5.500" stroke="#c9a66b" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M20 12v-2.500" stroke="#c9a66b" strokeWidth="1.800" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="display text-[21px] leading-none" style={{ letterSpacing: "-0.01em" }}>
          Home <em className="mx-0.5 text-brass">&amp;</em> Hill
        </span>
      )}
    </span>
  );
}

export const PHOTOS = {
  hero: "/img/hero.jpg",
  living: "/img/living.jpg",
  bedroom: "/img/bedroom.jpg",
  kitchen: "/img/kitchen.jpg",
  bathroom: "/img/bathroom.jpg",
  lounge: "/img/lounge.jpg",
  breakfast: "/img/breakfast.jpg",
  corner: "/img/corner.jpg",
  suite: "/img/suite.jpg",
  calm: "/img/calm.jpg",
} as const;

const PROPERTY_PHOTOS = [PHOTOS.hero, PHOTOS.living, PHOTOS.suite, PHOTOS.lounge, PHOTOS.calm];

export function propertyPhoto(name: string) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PROPERTY_PHOTOS[hash % PROPERTY_PHOTOS.length];
}

type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export const Icon = {
  calendar: (p: IconProps) => (
    <Base {...p}>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Base>
  ),
  users: (p: IconProps) => (
    <Base {...p}>
      <circle cx="9" cy="8" r="3.500" />
      <path d="M2.500 20c.6-3.600 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500" />
      <path d="M16 4.700a3.500 3.500 0 0 1 0 6.600M18.500 14.800c1.700.8 2.700 2.500 3 5.200" />
    </Base>
  ),
  key: (p: IconProps) => (
    <Base {...p}>
      <circle cx="8" cy="15" r="4.500" />
      <path d="m11.300 11.700 8.200-8.200M16 7l3 3M19.500 3.500 21 5" />
    </Base>
  ),
  sparkle: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900z" />
      <path d="M19 15l.7 1.800 1.800.7-1.800.7L19 20l-.7-1.800-1.800-.7 1.800-.7z" />
    </Base>
  ),
  check: (p: IconProps) => (
    <Base {...p}>
      <path d="m5 12.500 4.500 4.500L19 7.500" />
    </Base>
  ),
  shield: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 3 5 6v5.500c0 4.300 2.900 7.700 7 9.500 4.100-1.800 7-5.200 7-9.500V6z" />
      <path d="m9 12 2.200 2.200L15.200 10" />
    </Base>
  ),
  lock: (p: IconProps) => (
    <Base {...p}>
      <rect x="5" y="10.500" width="14" height="10" rx="2.500" />
      <path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" />
    </Base>
  ),
  send: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 19V5M6 11l6-6 6 6" />
    </Base>
  ),
  arrowRight: (p: IconProps) => (
    <Base {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Base>
  ),
  close: (p: IconProps) => (
    <Base {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  ),
  refresh: (p: IconProps) => (
    <Base {...p}>
      <path d="M20 11a8 8 0 0 0-14.300-4.300L4 8.500M4 4v4.500h4.500M4 13a8 8 0 0 0 14.300 4.300L20 15.500M20 20v-4.500h-4.500" />
    </Base>
  ),
  alert: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 4 2.800 19.500h18.400z" />
      <path d="M12 10v4.500M12 17.200v.1" />
    </Base>
  ),
  chat: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v8a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 3.500V17A2.500 2.500 0 0 1 4 14.500z" />
    </Base>
  ),
  broom: (p: IconProps) => (
    <Base {...p}>
      <path d="M14.500 3.500 11 11M7 12.500l8 3.500-2 5H4.500c1.500-2 2.500-5 2.500-8.500zM7 12.500l1.500-2.500 8 3.500L15 16" />
    </Base>
  ),
  tag: (p: IconProps) => (
    <Base {...p}>
      <path d="M3.500 12.300V5a1.500 1.500 0 0 1 1.500-1.500h7.300l8.200 8.200a1.500 1.500 0 0 1 0 2.100l-6.700 6.700a1.500 1.500 0 0 1-2.100 0z" />
      <circle cx="8" cy="8" r="1.300" />
    </Base>
  ),
  chart: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />
    </Base>
  ),
  sliders: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="10" cy="17" r="2" />
    </Base>
  ),
  home: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 11 12 4l8 7v8a1.500 1.500 0 0 1-1.500 1.500H5.500A1.500 1.500 0 0 1 4 19z" />
      <path d="M9.500 20.500V14h5v6.500" />
    </Base>
  ),
  clock: (p: IconProps) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M12 7.500V12l3 2" />
    </Base>
  ),
  external: (p: IconProps) => (
    <Base {...p}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v4.500A1.500 1.500 0 0 1 16.500 20h-11A1.500 1.500 0 0 1 4 18.500v-11A1.500 1.500 0 0 1 5.500 6H10" />
    </Base>
  ),
  camera: (p: IconProps) => (
    <Base {...p}>
      <path d="M4 8.500A1.500 1.500 0 0 1 5.500 7H8l1.500-2.500h5L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z" />
      <circle cx="12" cy="13" r="3.200" />
    </Base>
  ),
  search: (p: IconProps) => (
    <Base {...p}>
      <circle cx="11" cy="11" r="6.500" />
      <path d="m16 16 4.500 4.500" />
    </Base>
  ),
  sun: (p: IconProps) => (
    <Base {...p}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400" />
    </Base>
  ),
  moon: (p: IconProps) => (
    <Base {...p}>
      <path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z" />
    </Base>
  ),
  coffee: (p: IconProps) => (
    <Base {...p}>
      <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.500h1.500a2.500 2.500 0 0 1 0 5H16M8 3v2.500M12 3v2.500" />
    </Base>
  ),
  up: (p: IconProps) => (
    <Base {...p}>
      <path d="M12 20V5M6 11l6-6 6 6" />
    </Base>
  ),
  grid: (p: IconProps) => (
    <Base {...p}>
      <rect x="4" y="4" width="7" height="7" rx="1.500" />
      <rect x="13" y="4" width="7" height="7" rx="1.500" />
      <rect x="4" y="13" width="7" height="7" rx="1.500" />
      <rect x="13" y="13" width="7" height="7" rx="1.500" />
    </Base>
  ),
  chevronLeft: (p: IconProps) => (
    <Base {...p}>
      <path d="m14.500 6-6 6 6 6" />
    </Base>
  ),
  chevronRight: (p: IconProps) => (
    <Base {...p}>
      <path d="m9.500 6 6 6-6 6" />
    </Base>
  ),
  logout: (p: IconProps) => (
    <Base {...p}>
      <path d="M14 4h4.500A1.500 1.500 0 0 1 20 5.500v13a1.500 1.500 0 0 1-1.500 1.500H14M10 8l-4 4 4 4M6 12h9" />
    </Base>
  ),
  phone: (p: IconProps) => (
    <Base {...p}>
      <path d="M5 4h4l1.500 4.500-2 1.500a11 11 0 0 0 5.500 5.500l1.500-2L20 15v4a1.500 1.500 0 0 1-1.500 1.500C10.500 20 4 13.500 3.500 5.500A1.500 1.500 0 0 1 5 4z" />
    </Base>
  ),
};

export function initialsOf(name: string) {
  if (name.startsWith("+")) return name.slice(-2);
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-8 w-8 text-[11px]", md: "h-11 w-11 text-sm", lg: "h-14 w-14 text-base" } as const;
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-brand-dark font-semibold tracking-wide text-brass ring-1 ring-brass/40 ${sizes[size]}`}>
      {initialsOf(name)}
    </span>
  );
}

const TONES = {
  green: "bg-brand-soft text-brand-dark",
  amber: "bg-[#f3e2bf] text-[#6b4a12]",
  red: "bg-[#f3d5cb] text-[#8a2f16]",
  neutral: "bg-surface text-ink",
  blue: "bg-[#d9e3e6] text-[#1f4350]",
  dark: "bg-brand-dark text-cream",
} as const;

export type Tone = keyof typeof TONES;

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${TONES[tone]}`}>{children}</span>;
}

export function eur(n: number) {
  return `€${n.toFixed(2)}`;
}

export function prettyDate(d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) {
  const [y, m, day] = d.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts }).format(new Date(Date.UTC(y, m - 1, day)));
}

const EXTRA_LABELS: Record<string, string> = {
  early_checkin: "Early check-in",
  late_checkout: "Late check-out",
  breakfast: "Breakfast",
  upgrade: "Upgrade",
};

export function extraLabel(type: string) {
  return EXTRA_LABELS[type] || titleCase(type);
}

export function titleCase(s: string) {
  const spaced = s.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
