import {
  createServerSupabaseClient,
  createAdminClient,
} from "@/app/lib/supabase-server";
import { redirect } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import ApplicationList from "./ApplicationList";
import ProfileDropdown from "./ProfileDropdown";
import Footer from "@/app/components/Footer";
import EnrollmentCodeEntry from "./EnrollmentCodeEntry";
import ReviewStatusCard from "./ReviewStatusCard";
import SubmittedConfetti from "./SubmittedConfetti";
import HelpWidget from "@/app/parent/components/HelpWidget";
import PortalShell from "@/app/parent/_garden/PortalShell";
import { SectionHeader, btnInkSm } from "@/app/parent/_garden/ui";

export default async function ApplicationDashboard() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let apps: Record<string, string | null | boolean>[] = [];
  let fullName: string | null = null;
  let shadowBooking: { shadow_date: string } | null = null;
  // Suggest a tour or shadow day in "What Happens Next" until the family has booked a tour or paid for a shadow day.
  let hasTour = false;
  let hasShadowDay = false;
  if (user) {
    const adminClient = createAdminClient();

    const { data: grant } = await adminClient
      .schema("parent_app")
      .from("dashboard_access_grants")
      .select("owner_id")
      .eq("grantee_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (grant) {
      const { data: ownerEnrolled } = await adminClient
        .schema("parent_app")
        .from("applications")
        .select("id")
        .eq("user_id", grant.owner_id)
        .eq("status", "enrolled")
        .limit(1);
      if ((ownerEnrolled ?? []).length > 0) {
        redirect("/parent/home");
      }
      redirect("/parent/dashboard");
    }

    // Bookings made on the public pages are linked by email, not by account.
    const emailPattern = (user.email ?? "").replace(/[\\%_]/g, "\\$&");
    const [{ data }, { data: adminUser }, { data: booking }, { count: tourCount }, { count: shadowCount }] =
      await Promise.all([
        adminClient
          .schema("parent_app")
          .from("applications")
          .select("*")
          .eq("user_id", user.id),
        adminClient
          .schema("admin")
          .from("users")
          .select("full_name")
          .eq("id", user.id)
          .single(),
        adminClient
          .schema("marketing")
          .from("shadow_day_bookings")
          .select("shadow_date")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .single(),
        emailPattern
          ? adminClient
              .schema("marketing")
              .from("tour_bookings")
              .select("id", { count: "exact", head: true })
              .ilike("email", emailPattern)
              .eq("is_deleted", false)
              .in("status", ["pending", "confirmed", "completed"])
          : Promise.resolve({ count: 0 }),
        adminClient
          .schema("marketing")
          .from("shadow_day_bookings")
          .select("id", { count: "exact", head: true })
          .eq("payment_status", "paid")
          .or(emailPattern ? `user_id.eq.${user.id},email.ilike.${JSON.stringify(emailPattern)}` : `user_id.eq.${user.id}`),
      ]);
    hasTour = (tourCount ?? 0) > 0;
    hasShadowDay = (shadowCount ?? 0) > 0;
    apps = data ?? [];
    if (apps.some((app) => app.status === "enrolled")) {
      redirect("/parent/home");
    } else if (apps.some((app) => app.approved === true)) {
      redirect("/parent/dashboard");
    }
    fullName = adminUser?.full_name ?? null;
    if (booking) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const bookingDate = new Date(booking.shadow_date + "T00:00:00");
      if (bookingDate >= today) shadowBooking = booking;
    }
  }

  const accountFirstName = fullName?.split(" ")[0] ?? "there";
  const g1Name = (apps[0]?.g1_full_name as string | null) ?? accountFirstName;

  const inProgressCount = apps.filter((a) => a.status === "in_progress").length;
  const submittedCount = apps.filter((a) => a.status !== "in_progress" && a.status != null).length;
  const hasSubmitted = submittedCount > 0;

  function buildSubtitle() {
    const parts: string[] = [];
    if (inProgressCount > 0)
      parts.push(
        `${inProgressCount} in-progress application${inProgressCount !== 1 ? "s" : ""}`
      );
    if (submittedCount > 0)
      parts.push(
        `${submittedCount} submitted application${submittedCount !== 1 ? "s" : ""}`
      );
    if (parts.length === 0) return "No applications found.";
    return `You have ${parts.join(" and ")}.`;
  }

  return (
    <div className="bg-[#fff8ef]">
      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-black/5 bg-white/70 px-5 py-3 backdrop-blur">
          <Link href="/">
            <Image src="/assets/Logo.png" alt="Sage Field" width={50} height={24} className="object-contain" />
          </Link>
          {user?.email && <ProfileDropdown email={user.email} fullName={fullName} />}
        </header>

        <main className="flex-1">
          <PortalShell>
            <div className="mx-auto w-full max-w-6xl px-6 pb-20 pt-8 text-[var(--sf-ink)] sm:pt-12">
              {/* Confetti on first load after submission */}
              <Suspense>
                <SubmittedConfetti />
              </Suspense>

              {/* Welcome */}
              <h1 className="sf-display text-4xl leading-[1.05] sm:text-5xl">Welcome back, {g1Name}.</h1>
              <p className="mt-3 text-base font-semibold text-[var(--sf-soft)]">{buildSubtitle()}</p>

              <div className="mt-8 flex flex-col gap-4 empty:hidden">
                {/* Review notice — only shown when at least one app is submitted */}
                {hasSubmitted && (
                  <div className="rounded-[6px] bg-[var(--sf-butter)] px-5 py-4 shadow-[0_18px_40px_-24px_rgba(43,42,38,0.45)] sm:max-w-2xl" style={{ rotate: "-0.6deg" }}>
                    <p className="text-[15px] font-semibold leading-relaxed text-[#5c4500]">
                      <span className="font-extrabold">We&apos;re reviewing your application.</span> Our team will be in touch soon. In the
                      meantime,{" "}
                      <Link href="/" className="font-extrabold underline underline-offset-2 hover:text-[var(--sf-ink)]">
                        learn more about our programs
                      </Link>
                      .
                    </p>
                    <div className="mt-2">
                      <EnrollmentCodeEntry />
                    </div>
                  </div>
                )}

                {/* Shadow day banner */}
                {shadowBooking && (
                  <div className="flex flex-col gap-4 rounded-[28px] bg-[var(--sf-mint)]/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-lg" aria-hidden="true">
                        🌿
                      </span>
                      <div>
                        <p className="text-[15px] font-extrabold">You have an upcoming Shadow Day</p>
                        <p className="text-sm font-semibold text-[var(--sf-sage-deep)]">
                          {new Date(shadowBooking.shadow_date + "T00:00:00").toLocaleDateString("en-US", {
                            weekday: "long",
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                    </div>
                    <Link href="/shadow-day/dashboard" className={`${btnInkSm} shrink-0`}>
                      View Details
                    </Link>
                  </div>
                )}
              </div>

              {/* Application List */}
              <section className="mt-12" aria-labelledby="apps-heading">
                <SectionHeader id="apps-heading" title="My applications" note={inProgressCount > 0 ? "pick up where you left off ✏️" : undefined} />
                <ApplicationList apps={apps} />
              </section>

              {/* Progress tracker + what happens next */}
              {hasSubmitted && (
                <section className="mt-14" aria-labelledby="next-heading">
                  <ReviewStatusCard showTour={!hasTour} showShadowDay={!hasShadowDay} />
                </section>
              )}
            </div>
          </PortalShell>
        </main>
      </div>
      <Footer />
      <HelpWidget />
    </div>
  );
}
