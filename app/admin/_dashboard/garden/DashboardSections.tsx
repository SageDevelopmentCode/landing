"use client";

import Link from "next/link";
import type { ElementType } from "react";
import {
  Activity,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  MapPin,
  PenLine,
  School,
  Smartphone,
  Users,
} from "lucide-react";
import type { DashboardSnapshot } from "@/app/actions/getDashboardSnapshot";
import { Arrow, KidAvatar, SectionHeader, TINT_BG, TINT_FG, btnInkSm, linkSoft, type HomeTint } from "@/app/parent/_garden/ui";
import { fmt12, getEventDayMonth } from "@/app/parent/_garden/format";
import { calendarDaysBetween, useNow } from "@/app/parent/_garden/time";
import { Count, Panel, PanelEmpty } from "@/app/admin/_garden/kit";

/* ─── Helpers ──────────────────────────────────────────────────────────────── */

const PROGRAM_LABELS: Record<string, string> = {
  summer_26: "Summer '26",
  school_year_26_27: "School Year '26–'27",
  both: "Both Programs",
  homeschool_drop_in: "Homeschool Drop-In",
};

function fmtCurrency(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function fmtClockIn(isoTs: string) {
  return new Date(isoTs).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

function formatLongDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={linkSoft}>
      View all<span className="sr-only"> {label}</span> <Arrow />
    </Link>
  );
}

/* ─── Needs you ────────────────────────────────────────────────────────────── */

type Need = { key: string; emoji: string; tint: HomeTint; title: string; body: string; href: string; cta: string };

export function buildNeeds(pendingApplications: number, tours: DashboardSnapshot["upcoming_tours"]): Need[] {
  const pendingTours = tours.filter((t) => t.status === "pending").length;
  const needs: Need[] = [];
  if (pendingApplications > 0) {
    needs.push({
      key: "applications",
      emoji: "📋",
      tint: "coral",
      title: `${pendingApplications} application${pendingApplications === 1 ? "" : "s"} to review`,
      body: "Waiting in review.",
      href: "/admin/applications",
      cta: "Review applications",
    });
  }
  if (pendingTours > 0) {
    needs.push({
      key: "tours",
      emoji: "🗺️",
      tint: "butter",
      title: `${pendingTours} tour${pendingTours === 1 ? "" : "s"} to confirm`,
      body: "Upcoming tours still marked pending.",
      href: "/admin/marketing",
      cta: "Open tours",
    });
  }
  return needs;
}

export function NeedsYou({ needs }: { needs: Need[] }) {
  return (
    <section id="needs-you" aria-labelledby="admin-needs-you" className="scroll-mt-6">
      <SectionHeader id="admin-needs-you" title="Needs you" note={needs.length ? `${needs.length} to look at ↓` : undefined} />
      {needs.length === 0 ? (
        <div className="flex items-center gap-4 rounded-[28px] bg-[var(--sf-mint)]/70 px-6 py-6">
          <span className="text-4xl" aria-hidden="true">
            🌿
          </span>
          <div>
            <p className="sf-display text-2xl leading-tight text-[var(--sf-sage-deep)]">All caught up!</p>
            <p className="text-sm font-bold text-[var(--sf-sage-deep)]/80">Nothing needs your attention right now.</p>
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {needs.map((n) => (
            <li key={n.key} className={`flex flex-col rounded-[28px] p-5 ${TINT_BG[n.tint]}`}>
              <div className="flex gap-3.5">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-xl shadow-[0_3px_0_0_rgba(43,42,38,0.12)]"
                  aria-hidden="true"
                >
                  {n.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className={`text-[17px] font-extrabold leading-snug ${TINT_FG[n.tint]}`}>{n.title}</h3>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--sf-soft)]">{n.body}</p>
                </div>
              </div>
              <div className="mt-4 sm:ml-[58px]">
                <Link href={n.href} className={btnInkSm}>
                  {n.cta} <Arrow />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ─── Quick actions ────────────────────────────────────────────────────────── */

type QuickAction = { label: string; href: string; icon: ElementType; tint: string; newTab?: boolean };

const QUICK_ACTIONS: QuickAction[] = [
  { label: "Applications", href: "/admin/applications", icon: ClipboardList, tint: "bg-[var(--sf-sky)] text-[#2d5d86]" },
  { label: "Manual Payments", href: "/admin/payments", icon: PenLine, tint: "bg-[var(--sf-lav)] text-[#6b3f86]" },
  { label: "Budget", href: "/admin/budget", icon: DollarSign, tint: "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]" },
  { label: "Payroll", href: "/admin/payroll", icon: CreditCard, tint: "bg-[var(--sf-butter)] text-[#7a5b00]" },
  { label: "Pipeline", href: "/admin/pipeline", icon: Activity, tint: "bg-[var(--sf-coral)]/25 text-[var(--sf-coral-deep)]" },
  { label: "Impersonate", href: "/admin/impersonate", icon: Eye, tint: "bg-[var(--sf-peach)] text-[#a2552e]" },
  { label: "Teacher View", href: "/teacher/dashboard", icon: School, tint: "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]", newTab: true },
];

const tileClass =
  "group flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-[22px] bg-white p-3 text-center shadow-[0_3px_0_0_rgba(43,42,38,0.08)] ring-1 ring-[var(--sf-ink)]/[0.06] transition-all hover:-translate-y-1 hover:shadow-[0_6px_0_0_rgba(43,42,38,0.1)] focus-visible:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-0 cursor-pointer";

export function QuickActions() {
  return (
    <section aria-labelledby="admin-quick-actions">
      <SectionHeader id="admin-quick-actions" title="Quick Actions" />
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-7">
        {QUICK_ACTIONS.map(({ label, href, icon: Icon, tint, newTab }) => (
          <li key={href} className="min-w-0">
            <Link
              href={href}
              target={newTab ? "_blank" : undefined}
              rel={newTab ? "noopener noreferrer" : undefined}
              className={tileClass}
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-transform group-hover:-rotate-6 group-focus-visible:-rotate-6 ${tint}`}
              >
                <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="text-xs font-extrabold leading-tight text-[var(--sf-ink)]">
                {label}
                {newTab ? <span className="sr-only"> (opens in a new tab)</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ─── Program countdowns ───────────────────────────────────────────────────── */

export type ProgramConfig = { name: string; date: string; tint: HomeTint; emoji: string };

function ProgramCard({ program }: { program: ProgramConfig }) {
  const now = useNow();
  const days = now ? calendarDaysBetween(now, new Date(`${program.date}T00:00:00`)) : null;
  const started = days !== null && days <= 0;

  return (
    <li className={`relative overflow-hidden rounded-[28px] p-5 sm:p-6 ${TINT_BG[program.tint]}`}>
      <span className="absolute -right-2 -top-3 text-6xl opacity-25" aria-hidden="true">
        {program.emoji}
      </span>
      <h3 className="text-[15px] font-extrabold leading-snug">{program.name}</h3>
      <p className={`text-sm font-bold ${TINT_FG[program.tint]}`}>{formatLongDate(program.date)}</p>
      <div className="mt-4 min-h-[3.25rem]">
        {days === null ? null : started ? (
          <p className={`sf-display text-[1.9rem] leading-none ${TINT_FG[program.tint]}`}>
            <span aria-hidden="true">✓ </span>Program started
          </p>
        ) : (
          <p className="flex items-baseline gap-2">
            <Count value={days} className="sf-display text-5xl leading-none" />
            <span className="text-sm font-extrabold text-[var(--sf-soft)]">days away</span>
          </p>
        )}
      </div>
    </li>
  );
}

export function ProgramCountdowns({ programs }: { programs: ProgramConfig[] }) {
  return (
    <section aria-labelledby="admin-programs">
      <h2 id="admin-programs" className="sr-only">
        Programs
      </h2>
      <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {programs.map((p) => (
          <ProgramCard key={p.name} program={p} />
        ))}
      </ul>
    </section>
  );
}

/* ─── Clocked in ───────────────────────────────────────────────────────────── */

export function ClockedInPanel({ sessions }: { sessions: DashboardSnapshot["active_sessions"] }) {
  return (
    <Panel
      id="admin-clocked-in"
      title="Clocked In"
      icon={<Clock className="h-5 w-5" />}
      tint="bg-[var(--sf-butter)] text-[#7a5b00]"
      action={<ViewAll href="/admin/payroll" label="clocked in" />}
    >
      {sessions.length === 0 ? (
        <PanelEmpty emoji="☕">No one clocked in today</PanelEmpty>
      ) : (
        <>
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--sf-mint)] px-3 py-1 text-xs font-extrabold text-[var(--sf-sage-deep)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--sf-sage)] motion-reduce:animate-none" aria-hidden="true" />
            {sessions.length} active
          </p>
          <ul className="flex flex-col gap-1">
            {sessions.map((s) => (
              <li key={s.id} className="flex min-h-11 items-center gap-3 rounded-2xl px-1">
                <KidAvatar id={s.id} name={s.full_name ?? "Unknown"} imageUrl={s.profile_image_url} size="h-9 w-9 text-xs" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">{s.full_name ?? "Unknown"}</span>
                <span className="shrink-0 text-xs font-bold text-[var(--sf-soft)]">since {fmtClockIn(s.clock_in_at)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/* ─── Enrolled students ────────────────────────────────────────────────────── */

export function EnrollmentPanel({ rows }: { rows: DashboardSnapshot["enrollment"] }) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <Panel
      id="admin-enrolled"
      title="Enrolled Students"
      icon={<Users className="h-5 w-5" />}
      tint="bg-[var(--sf-sky)] text-[#2d5d86]"
      action={<ViewAll href="/admin/applications" label="enrolled students" />}
    >
      {rows.length === 0 ? (
        <PanelEmpty>No enrolled students</PanelEmpty>
      ) : (
        <>
          <p className="mb-4 flex items-baseline gap-2">
            <Count value={total} className="sf-display text-5xl leading-none" />
            <span className="text-sm font-extrabold text-[var(--sf-soft)]">total</span>
          </p>
          <ul className="flex flex-col gap-3">
            {rows.map((r) => (
              <li key={r.program}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-bold text-[var(--sf-ink)]">{PROGRAM_LABELS[r.program] ?? r.program}</span>
                  <span className="shrink-0 font-extrabold tabular-nums">{r.count}</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--sf-ink)]/[0.07]" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-[var(--sf-sage)]"
                    style={{ width: `${total ? Math.max((r.count / total) * 100, 4) : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/* ─── Mobile app users ─────────────────────────────────────────────────────── */

export function MobileAppPanel({ mobileAppUsers }: { mobileAppUsers: DashboardSnapshot["mobile_app_users"] }) {
  return (
    <Panel id="admin-app-users" title="Mobile App Users" icon={<Smartphone className="h-5 w-5" />} tint="bg-[var(--sf-lav)] text-[#6b3f86]">
      {mobileAppUsers.count === 0 ? (
        <PanelEmpty emoji="📱">No users on the app</PanelEmpty>
      ) : (
        <>
          <p className="mb-3 inline-flex items-center rounded-full bg-[var(--sf-lav)] px-3 py-1 text-xs font-extrabold text-[#6b3f86]">
            {mobileAppUsers.count} on the app
          </p>
          <ul className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
            {mobileAppUsers.users.map((u) => (
              <li key={u.id} className="flex min-h-10 min-w-0 items-center gap-3">
                <KidAvatar id={u.id} name={u.full_name ?? u.email} size="h-8 w-8 text-[11px]" />
                <span className="min-w-0 flex-1 truncate text-sm font-extrabold">{u.full_name ?? u.email}</span>
                {u.role ? <span className="shrink-0 text-xs font-bold capitalize text-[var(--sf-soft)]">{u.role}</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/* ─── This month ───────────────────────────────────────────────────────────── */

export function MoneyPanel({ financials }: { financials: DashboardSnapshot["financials"] }) {
  const net = financials.revenue - financials.expenses;
  const isProfit = net >= 0;
  return (
    <Panel
      id="admin-this-month"
      title="This Month"
      icon={<DollarSign className="h-5 w-5" />}
      tint="bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]"
      action={<ViewAll href="/admin/budget" label="budget" />}
    >
      <dl className="flex flex-col gap-2.5 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="font-bold text-[var(--sf-soft)]">Revenue</dt>
          <dd className="sf-display text-xl tabular-nums text-[var(--sf-sage-deep)]">{fmtCurrency(financials.revenue)}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="font-bold text-[var(--sf-soft)]">Expenses</dt>
          <dd className="sf-display text-xl tabular-nums text-[var(--sf-coral-deep)]">{fmtCurrency(financials.expenses)}</dd>
        </div>
        <div
          className={`mt-1 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
            isProfit ? "bg-[var(--sf-mint)]/80 text-[var(--sf-sage-deep)]" : "bg-[var(--sf-coral)]/20 text-[var(--sf-coral-deep)]"
          }`}
        >
          <dt className="font-extrabold">{isProfit ? "Net Profit" : "Net Loss"}</dt>
          <dd className="sf-display text-2xl tabular-nums">
            {isProfit ? "+" : ""}
            {fmtCurrency(net)}
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

/* ─── Upcoming tours ───────────────────────────────────────────────────────── */

const TOUR_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-[var(--sf-butter)] text-[#7a5b00]" },
  confirmed: { label: "✓ Confirmed", cls: "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]" },
};

export function ToursPanel({ tours }: { tours: DashboardSnapshot["upcoming_tours"] }) {
  return (
    <Panel
      id="admin-tours"
      title="Upcoming Tours"
      icon={<MapPin className="h-5 w-5" />}
      tint="bg-[var(--sf-peach)] text-[#a2552e]"
      action={<ViewAll href="/admin/marketing" label="tours" />}
    >
      {tours.length === 0 ? (
        <PanelEmpty emoji="🗺️">No upcoming tours</PanelEmpty>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {tours.map((t) => {
            const d = getEventDayMonth(t.tour_date);
            const status = TOUR_STATUS[t.status] ?? { label: t.status, cls: "bg-[var(--sf-ink)]/[0.06] text-[var(--sf-soft)] capitalize" };
            return (
              <li key={t.id} className="flex items-center gap-3 rounded-[20px] bg-[var(--sf-cream)] p-2.5 pr-3">
                <span className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-white shadow-[0_3px_0_0_rgba(43,42,38,0.08)]">
                  <span className="text-[10px] font-extrabold uppercase text-[var(--sf-coral-deep)]">{d.month}</span>
                  <span className="sf-display text-xl leading-none">{d.day}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-extrabold">
                    {t.first_name} {t.last_name}
                  </p>
                  <p className="text-xs font-bold text-[var(--sf-soft)]">
                    {d.weekday} · {fmt12(t.tour_time)}
                    {t.num_children > 0 && ` · ${t.num_children} child${t.num_children !== 1 ? "ren" : ""}`}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${status.cls}`}>{status.label}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

