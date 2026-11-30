import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, isAdminSession } from "@/lib/auth";
import { isAdminConfigured } from "@/lib/config";
import { Icon, Logo } from "@/components/brand";
import LiveDashboard from "./LiveDashboard";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  if (!isAdminConfigured()) {
    return (
      <main className="grain flex min-h-screen flex-col items-center justify-center bg-forest px-6 text-center text-cream">
        <Logo tone="light" />
        <span className="mt-12 flex h-16 w-16 items-center justify-center rounded-full bg-cream/10 text-brass">
          <Icon.lock className="h-7 w-7" />
        </span>
        <h1 className="display mt-7 text-5xl">
          Live reservations are <em>locked.</em>
        </h1>
        <p className="mt-4 max-w-md text-cream/70">This page shows real guest details, so it only opens once a staff password is set. Add ADMIN_PASSWORD in the server settings, then sign in.</p>
        <Link href="/admin" className="mt-8 rounded-full border border-cream/25 px-6 py-3 text-sm font-semibold transition hover:border-brass">
          Back to the dashboard
        </Link>
      </main>
    );
  }
  const store = await cookies();
  if (!isAdminSession(store.get(ADMIN_COOKIE)?.value)) {
    redirect("/admin/login");
  }
  return <LiveDashboard />;
}
