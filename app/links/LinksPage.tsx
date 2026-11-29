"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, Facebook, Instagram, Mail, MapPin } from "lucide-react";
import { SCHOOL_YEAR_WEEKS } from "@/app/lib/highlights/weeks";
import { Reveal } from "@/app/_garden/motion";
import { Draw, Leaf, Pill, Squiggle, Star, Sun } from "@/app/_garden/ui";
import {
  ACCOUNT,
  FEATURED,
  FOOTER,
  HEADER,
  HIGHLIGHTS,
  LINK_GROUPS,
  SOCIALS,
  type LinkItem,
  type LinkTint,
} from "./content";

const TILE: Record<LinkTint, string> = {
  mint: "bg-[var(--sf-mint)]",
  butter: "bg-[var(--sf-butter)]",
  sky: "bg-[var(--sf-sky)]",
  peach: "bg-[var(--sf-peach)]",
  lav: "bg-[var(--sf-lav)]",
};

const FOCUS_RING = "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sage)]/40";

/** Internal routes use next/link; tel:/mailto: use a plain anchor in the same tab. */
function SmartLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

function LinkCard({ link, tint, outline = false }: { link: LinkItem; tint: LinkTint; outline?: boolean }) {
  return (
    <SmartLink
      href={link.href}
      className={`group flex items-center gap-4 rounded-[28px] p-3 pr-5 text-[var(--sf-ink)] transition-all duration-200 hover:-translate-y-0.5 focus-visible:-translate-y-0.5 ${FOCUS_RING} ${
        outline
          ? "border-2 border-dashed border-[var(--sf-ink)]/15 bg-transparent hover:border-[var(--sf-ink)]/30 hover:bg-white/60"
          : "bg-white shadow-[0_14px_34px_-24px_rgba(43,42,38,0.55)] hover:shadow-[0_22px_40px_-24px_rgba(43,42,38,0.6)]"
      }`}
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110 group-focus-visible:-rotate-12 group-focus-visible:scale-110 ${TILE[tint]}`}
        aria-hidden="true"
      >
        {link.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold leading-tight">{link.title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-[var(--sf-soft)]">{link.subtitle}</span>
      </span>
      <ChevronRight
        className="h-5 w-5 shrink-0 text-[var(--sf-ink)]/30 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--sf-ink)]/60 group-focus-visible:translate-x-1"
        aria-hidden="true"
      />
    </SmartLink>
  );
}

function FeaturedButton({ link, tone }: { link: LinkItem; tone: "coral" | "sage" }) {
  const toneCls =
    tone === "coral"
      ? "bg-[var(--sf-coral)] shadow-[0_6px_0_0_var(--sf-coral-deep)] hover:shadow-[0_8px_0_0_var(--sf-coral-deep)] active:shadow-[0_2px_0_0_var(--sf-coral-deep)] focus-visible:ring-[var(--sf-coral)]/40"
      : "bg-[var(--sf-sage)] shadow-[0_6px_0_0_var(--sf-sage-deep)] hover:shadow-[0_8px_0_0_var(--sf-sage-deep)] active:shadow-[0_2px_0_0_var(--sf-sage-deep)] focus-visible:ring-[var(--sf-sage)]/40";
  return (
    <Link
      href={link.href}
      className={`group flex items-center gap-4 rounded-[28px] p-3.5 pr-5 text-white transition-all duration-200 hover:-translate-y-0.5 focus-visible:-translate-y-0.5 active:translate-y-1 focus-visible:outline-none focus-visible:ring-4 ${toneCls}`}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/25 text-2xl transition-transform duration-300 group-hover:rotate-12 group-focus-visible:rotate-12"
        aria-hidden="true"
      >
        {link.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-extrabold leading-tight">{link.title}</span>
        <span className="mt-0.5 block text-sm font-semibold leading-snug text-white/90">{link.subtitle}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
    </Link>
  );
}

function GroupHeading({ children, tint }: { children: ReactNode; tint: "sage" | "butter" | "sky" | "coral" | "lav" }) {
  return (
    <h2 className="mb-3 px-1">
      <Pill tint={tint}>{children}</Pill>
    </h2>
  );
}

function Highlights() {
  const weeks = SCHOOL_YEAR_WEEKS.filter((w) => w.href && w.coverImage);
  const [latest, ...rest] = weeks;
  const more = rest.slice(0, HIGHLIGHTS.moreCount);
  if (!latest) return null;
  return (
    <section aria-labelledby="links-highlights">
      <h2 id="links-highlights" className="mb-3 px-1">
        <Pill tint="lav">
          {HIGHLIGHTS.emoji} {HIGHLIGHTS.label}
        </Pill>
      </h2>
      <div className="relative rounded-[36px] bg-[var(--sf-lav)]/55 px-5 pb-6 pt-7">
        <p className="sf-hand absolute -top-3 right-6 rotate-3 text-lg text-[#6b3f86]" aria-hidden="true">
          {HIGHLIGHTS.latestNote}
        </p>

        <Reveal y={30}>
          <div>
            <Link
              href={latest.href!}
              className={`sf-polaroid group relative block transition-transform duration-300 hover:!rotate-0 focus-visible:!rotate-0 ${FOCUS_RING}`}
              style={{ rotate: "-1.5deg" }}
            >
              <span
                className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 -rotate-3 bg-[var(--sf-butter)]/90"
                aria-hidden="true"
              />
              <span className="relative block aspect-[4/3] overflow-hidden rounded-[3px] bg-[var(--sf-cream)]">
                <Image
                  src={latest.coverImage!}
                  alt={`Week ${latest.week} highlights: ${latest.theme}`}
                  fill
                  sizes="(max-width: 448px) 100vw, 408px"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </span>
              <span className="block px-1 pt-3">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="sf-display text-2xl">Week {latest.week}</span>
                  <span className="rounded-full bg-[var(--sf-lav)] px-2.5 py-0.5 text-xs font-extrabold text-[#6b3f86]">
                    {HIGHLIGHTS.program} · {latest.dates}
                  </span>
                </span>
                <span className="sf-hand mt-1 block text-xl leading-snug text-[var(--sf-sage-deep)]">{latest.theme}</span>
              </span>
            </Link>
          </div>
        </Reveal>

        {more.length > 0 && (
          <ul
            className="-mx-5 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ scrollPaddingInline: "1.25rem" }}
            aria-label="More recent weeks"
          >
            {more.map((w, i) => (
              <li key={w.week} className="w-36 shrink-0 snap-start">
                <Link
                  href={w.href!}
                  className={`sf-polaroid block !p-2 !pb-2.5 transition-transform duration-300 hover:!rotate-0 focus-visible:!rotate-0 ${FOCUS_RING}`}
                  style={{ rotate: `${i % 2 ? 2 : -2}deg` }}
                >
                  <span className="relative block aspect-square overflow-hidden rounded-[3px] bg-[var(--sf-cream)]">
                    <Image src={w.coverImage!} alt="" fill sizes="144px" className="object-cover" />
                  </span>
                  <span className="mt-2 block px-0.5 text-sm font-extrabold leading-tight">Week {w.week}</span>
                  <span className="block px-0.5 text-xs text-[var(--sf-soft)]">{w.dates}</span>
                  <span className="sr-only">: {w.theme}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 text-center">
          <Link
            href={HIGHLIGHTS.allHref}
            className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-[var(--sf-ink)] bg-white px-6 py-3 text-sm font-extrabold text-[var(--sf-ink)] shadow-[0_5px_0_0_var(--sf-ink)] transition-all duration-200 hover:-translate-y-0.5 focus-visible:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_0_var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-lav)]"
          >
            {HIGHLIGHTS.allLabel}
          </Link>
        </div>
      </div>
    </section>
  );
}

function Socials() {
  return (
    <section aria-labelledby="links-socials">
      <h2 id="links-socials" className="mb-3 px-1">
        <Pill tint="coral">
          {SOCIALS.emoji} {SOCIALS.label}
        </Pill>
      </h2>
      <Reveal className="grid grid-cols-2 gap-3" y={24} stagger={0.08}>
        {SOCIALS.links.map((s) => {
          const Icon = s.name === "Instagram" ? Instagram : Facebook;
          return (
            <div key={s.name}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col items-start gap-3 rounded-[28px] p-4 text-white transition-all duration-200 hover:-translate-y-0.5 focus-visible:-translate-y-0.5 active:translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-ink)]/25"
                style={{ backgroundColor: s.bg, boxShadow: `0 6px 0 0 ${s.shadow}` }}
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 transition-transform duration-300 group-hover:-rotate-12 group-focus-visible:-rotate-12">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-extrabold leading-tight">{s.name}</span>
                  <span className="block text-sm text-white/85">{SOCIALS.handle}</span>
                </span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </div>
          );
        })}
      </Reveal>
    </section>
  );
}

/** Standalone link-in-bio page in the Garden design system (no Navbar/Footer/popup). */
export default function LinksPage() {
  return (
    <main className="relative min-h-screen overflow-x-clip bg-[var(--sf-cream)] px-5 pb-16 pt-12">
      {/* Soft pastel washes behind the column */}
      <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-[var(--sf-mint)]/60 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-24 top-[46rem] h-80 w-80 rounded-full bg-[var(--sf-peach)]/60 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-20 bottom-40 h-72 w-72 rounded-full bg-[var(--sf-sky)]/60 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto w-full max-w-md">
        {/* Header */}
        <header className="relative flex flex-col items-center text-center">
          <Draw className="pointer-events-none absolute -left-1 top-0 block w-14 -rotate-12">
            <Leaf />
          </Draw>
          <Draw className="pointer-events-none absolute -right-1 -top-4 block w-16" delay={0.2}>
            <Sun />
          </Draw>

          <Link
            href="/"
            className={`relative flex h-24 w-24 items-center justify-center rounded-full bg-white shadow-[0_6px_0_0_rgba(43,42,38,0.1)] transition-transform duration-300 hover:!rotate-0 focus-visible:!rotate-0 ${FOCUS_RING}`}
            style={{ rotate: "-4deg" }}
          >
            <span className="relative block h-16 w-16">
              <Image src="/assets/Logo.png" alt="Sage Field home" fill sizes="64px" className="object-contain" preload />
            </span>
          </Link>

          <h1 className="sf-display mt-6 text-[2.6rem] leading-[0.95]">
            {HEADER.name}{" "}
            <span className="relative inline-block">
              {HEADER.nameHighlight}
              <Draw className="absolute -bottom-3 left-0 block w-full" delay={0.3}>
                <Squiggle color="var(--sf-butter)" className="w-full" />
              </Draw>
            </span>
          </h1>
          <p className="sf-hand mt-4 text-2xl text-[var(--sf-sage-deep)]">{HEADER.subtitle}</p>
          <a
            href={HEADER.mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-sm font-extrabold text-[var(--sf-soft)] shadow-[0_4px_0_0_rgba(43,42,38,0.08)] transition-colors hover:text-[var(--sf-ink)] ${FOCUS_RING}`}
          >
            <MapPin className="h-4 w-4 text-[var(--sf-coral-deep)]" aria-hidden="true" />
            {HEADER.address}
            <span className="sr-only">(opens Google Maps in a new tab)</span>
          </a>
        </header>

        {/* Featured CTAs */}
        <Reveal className="relative mt-10 space-y-4" y={24} stagger={0.08}>
          <div>
            <FeaturedButton link={FEATURED.apply} tone="coral" />
          </div>
          <div>
            <FeaturedButton link={FEATURED.tour} tone="sage" />
          </div>
          <Draw className="pointer-events-none absolute -right-3 -top-5 block w-9 rotate-12" delay={0.4}>
            <Star color="var(--sf-coral)" />
          </Draw>
        </Reveal>

        <div className="mt-10 space-y-9">
          {LINK_GROUPS.map((group) => (
            <section key={group.id} aria-labelledby={`links-${group.id}`}>
              <div id={`links-${group.id}`}>
                <GroupHeading tint={group.pill}>
                  {group.emoji} {group.label}
                </GroupHeading>
              </div>
              <Reveal className="space-y-3" y={24} stagger={0.06}>
                {group.links.map((link) => (
                  <div key={link.href}>
                    <LinkCard link={link} tint={group.tint} />
                  </div>
                ))}
              </Reveal>
            </section>
          ))}

          <Highlights />
          <Socials />

          <div>
            <LinkCard link={ACCOUNT} tint="peach" outline />
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center">
          <a
            href={`mailto:${FOOTER.email}`}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-extrabold text-[var(--sf-ink)] underline decoration-[var(--sf-coral)] decoration-2 underline-offset-4 ${FOCUS_RING}`}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {FOOTER.email}
          </a>
          <p className="mt-2 text-xs text-[var(--sf-soft)]">
            © {new Date().getFullYear()} {FOOTER.copyright}
          </p>
        </footer>
      </div>
    </main>
  );
}
