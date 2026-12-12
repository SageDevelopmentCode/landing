"use client";

import { Reveal } from "@/app/_garden/motion";
import Link from "next/link";
import { SectionHeader, btnInkSm, cardBase } from "@/app/parent/_garden/ui";

const TIMELINE_STEPS = [
  { label: "Applied" },
  { label: "Under Review", active: true },
  { label: "Enrollment" },
];

const NEXT_STEPS = [
  {
    emoji: "✅",
    title: "Application received",
    desc: "Your application is in our system and confirmed.",
  },
  {
    emoji: "📋",
    title: "Team reviews",
    desc: "Our admissions team is reading through your submission.",
  },
  {
    emoji: "📞",
    title: "We'll give you a call",
    desc: "Someone from our team will reach out to learn more about your child, answer your questions, and make sure Sage Field is the right fit.",
  },
];

const TINTS = ["bg-[var(--sf-mint)]", "bg-[var(--sf-sky)]", "bg-[var(--sf-peach)]"];

const VISITS = {
  tour: {
    emoji: "🏡",
    tint: "bg-[var(--sf-lav)]",
    title: "Schedule a tour",
    desc: "A private 45-minute visit: see the classrooms and outdoor space, meet the team, and ask anything.",
    cta: "Book a tour",
    href: "/tour",
  },
  shadow: {
    emoji: "🎒",
    tint: "bg-[var(--sf-butter)]",
    title: "Try a shadow day",
    desc: "A full school day for your child, 9AM to 3PM, with real lessons, outdoor time and lunch with classmates. $20, Monday to Thursday.",
    cta: "Reserve a shadow day",
    href: "/shadow",
  },
} as const;

export default function ReviewStatusCard({
  showTour = false,
  showShadowDay = false,
}: {
  /** Families who haven't booked a tour yet. */
  showTour?: boolean;
  /** Families who haven't booked a shadow day yet. */
  showShadowDay?: boolean;
}) {
  const visits = [showTour && VISITS.tour, showShadowDay && VISITS.shadow].filter((v) => v !== false);
  const activeIndex = TIMELINE_STEPS.findIndex((s) => s.active);
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
      <div>
        <SectionHeader id="next-heading" title="What Happens Next" />
        <Reveal className="flex flex-col gap-3" stagger={0.08} y={14}>
          {NEXT_STEPS.map((step, i) => (
            <div key={step.title} className={`${cardBase} flex items-start gap-4 p-5`}>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${TINTS[i]}`} aria-hidden="true">
                {step.emoji}
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold leading-tight">{step.title}</h3>
                <p className="mt-1 text-sm font-semibold leading-relaxed text-[var(--sf-soft)]">{step.desc}</p>
              </div>
            </div>
          ))}
        </Reveal>

        {visits.length > 0 ? (
          <div className="mt-8">
            <p className="sf-hand text-xl text-[var(--sf-sage-deep)]">while you wait, come see us ✏️</p>
            <Reveal className={`mt-3 grid gap-3 ${visits.length > 1 ? "sm:grid-cols-2" : ""}`} stagger={0.08} y={14}>
              {visits.map((visit) => (
                <div key={visit.title} className={`${cardBase} flex flex-col gap-4 p-5`}>
                  <div className="flex items-start gap-4">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl ${visit.tint}`} aria-hidden="true">
                      {visit.emoji}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold leading-tight">{visit.title}</h3>
                      <p className="mt-1 text-sm font-semibold leading-relaxed text-[var(--sf-soft)]">{visit.desc}</p>
                    </div>
                  </div>
                  <Link href={visit.href} className={`${btnInkSm} mt-auto self-start`}>
                    {visit.cta} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              ))}
            </Reveal>
          </div>
        ) : null}
      </div>

      <div>
        <SectionHeader title="Application Progress" />
        <ol className={`${cardBase} flex flex-col gap-0 p-5`}>
          {TIMELINE_STEPS.map((step, i) => {
            const done = i < activeIndex;
            const active = i === activeIndex;
            return (
              <li key={step.label} className="relative flex items-center gap-3 py-2.5">
                {i < TIMELINE_STEPS.length - 1 ? (
                  <span
                    className={`absolute left-[13px] top-[34px] h-[calc(100%-20px)] w-0.5 ${done ? "bg-[var(--sf-sage)]" : "bg-[var(--sf-ink)]/10"}`}
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                    done
                      ? "bg-[var(--sf-sage)] text-white"
                      : active
                        ? "bg-[var(--sf-butter)] text-[var(--sf-ink)] ring-4 ring-[var(--sf-butter)]/40"
                        : "bg-white text-[var(--sf-soft)] ring-2 ring-[var(--sf-ink)]/15"
                  }`}
                  aria-hidden="true"
                >
                  {done ? "✓" : i + 1}
                </span>
                <span className={`text-[15px] ${active ? "font-extrabold text-[var(--sf-ink)]" : done ? "font-bold text-[var(--sf-sage-deep)]" : "font-semibold text-[var(--sf-soft)]"}`}>
                  {step.label}
                  <span className="sr-only">{done ? " (done)" : active ? " (current step)" : ""}</span>
                </span>
                {active ? <span className="sf-hand ml-auto text-lg text-[var(--sf-sage-deep)]" aria-hidden="true">you are here</span> : null}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
