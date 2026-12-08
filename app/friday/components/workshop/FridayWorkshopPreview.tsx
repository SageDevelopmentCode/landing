"use client";

import Link from "next/link";
import { useRef } from "react";
import { useInView } from "framer-motion";
import { FUN_FRIDAY_DROPIN_CENTS } from "@/shared/billing/school-year";
import { useMediaQuery } from "@/app/_garden/motion";
import { useReplay } from "../thankful/hooks";
import GingerbreadBuddy from "./GingerbreadBuddy";
import { LightString, SnowDrift, Snowfall } from "./Scenery";
import { BG, CRAFTS, DEFAULT_BUDDY, EVENT, feltFor, type CraftId } from "./data";
import { WorkshopPill, btnGold } from "./ui";
import "../../workshop.css";

const PRICE = FUN_FRIDAY_DROPIN_CENTS / 100;

/** Small picture of each craft, waiting behind its door. */
function CraftPicture({ id }: { id: CraftId }) {
  if (id === "gingerbread") return <GingerbreadBuddy felt={feltFor(0)} className="h-full" />;
  return (
    <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden>
      {id === "slime" ? (
        <>
          <path d="M14 70 C8 34 40 14 64 20 C96 22 114 48 106 76 C102 98 84 92 82 106 C80 116 68 114 66 100 C50 104 46 96 42 108 C38 116 28 110 30 98 C20 94 16 84 14 70 Z" fill="#fff" stroke="#F3A3AE" strokeWidth="5" />
          <path d="M60 60 C50 44 60 30 78 30 M60 60 C76 50 92 58 92 74 M60 60 C62 78 50 88 36 84 M60 60 C44 64 28 54 32 40" fill="none" stroke="#D93248" strokeWidth="10" strokeLinecap="round" />
          <circle cx="48" cy="62" r="4.5" fill="#2b2a26" />
          <circle cx="72" cy="62" r="4.5" fill="#2b2a26" />
          <path d="M54 72 q6 7 12 0" fill="none" stroke="#2b2a26" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M60 2 V16" stroke="#17513C" strokeWidth="3" />
          <rect x="50" y="14" width="20" height="12" rx="3" fill="#F7C653" />
          <circle cx="60" cy="68" r="43" fill="#2C8460" />
          <path d="M18 60 l12 10 12 -10 12 10 12 -10 12 10 12 -10 12 10 M19 78 l11 10 12 -10 12 10 12 -10 12 10 12 -10 11 10" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
          <path d="M60 46 l6 14 15 1 -12 10 4 15 -13 -8 -13 8 4 -15 -12 -10 15 -1 Z" fill="#F7C653" />
          <path d="M28 54 Q32 38 46 34" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
        </>
      )}
    </svg>
  );
}

/** Homepage teaser for the current Friday event: a workshop front with three advent doors. */
export default function FridayWorkshopPreview() {
  const dance = useReplay(1300);
  const doorsRef = useRef<HTMLDivElement>(null);
  const seen = useInView(doorsRef, { once: true, margin: "-35% 0px -25% 0px" });
  // Touch screens can't hover, so their doors swing open on their own.
  const canHover = useMediaQuery("(hover: hover)");
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const open = reduced || (seen && !canHover);

  return (
    <div>
      <SnowDrift top={BG.cream} bottom={BG.night} />
      <section className="relative overflow-hidden pb-20 pt-16 text-white lg:pb-28 lg:pt-20" style={{ backgroundColor: BG.night }} aria-labelledby="sw-promo-title">
        <Snowfall count={30} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 sm:px-10 lg:grid-cols-[1fr_1.1fr] lg:px-16">
          <div>
            <WorkshopPill tone="gold">🎅🏽 This Friday · {EVENT.shortDate} · Limited Spots</WorkshopPill>
            <h2 id="sw-promo-title" className="sf-display mt-5 text-5xl leading-[0.95] md:text-7xl">
              Santa’s <span className="text-[#F7C653]">Workshop</span> Adventures
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/90">
              Swirl peppermint slime, paint ornaments, and stitch up felt gingerbread men at Sage Field.
            </p>
            <dl className="mt-7 grid max-w-lg grid-cols-2 gap-x-6 gap-y-4">
              {[
                { term: "Date", value: EVENT.longDate },
                { term: "Time", value: `${EVENT.dropOff} – ${EVENT.pickUp}` },
                { term: "Entry", value: `$${PRICE} / child` },
                { term: "Ages", value: EVENT.ages },
              ].map((spec) => (
                <div key={spec.term} className="border-l-4 border-[#C8283C] pl-3">
                  <dt className="text-sm font-extrabold text-[#FFD98A]">{spec.term}</dt>
                  <dd className="text-lg font-extrabold">{spec.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/friday" className={btnGold}>
                Enter the Workshop →
              </Link>
              <p className="font-bold text-white/85">No enrollment required · One-time drop-in</p>
            </div>
          </div>

          <div className="relative pt-24 sm:pt-28">
            <button
              type="button"
              onClick={dance.play}
              aria-label="Make the gingerbread buddy dance"
              className="absolute right-[12%] top-0 w-24 cursor-pointer rounded-3xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/70 sm:w-[6.6rem]"
            >
              <GingerbreadBuddy felt={feltFor(DEFAULT_BUDDY.feltIndex)} outfit={DEFAULT_BUDDY.outfit} dancing={dance.on} className="w-full" />
            </button>
            <div className="relative h-9 rounded-full bg-white shadow-[0_8px_0_rgba(0,0,0,0.15)]" aria-hidden>
              <LightString className="absolute inset-x-6 top-6 z-10" wire="#3F2413" />
            </div>
            <div ref={doorsRef} className="sw-wood mx-3 grid grid-cols-3 gap-2.5 rounded-b-[32px] px-3 pb-6 pt-20 sm:gap-5 sm:px-6">
              {CRAFTS.map((craft, i) => (
                <Link
                  key={craft.id}
                  href="/friday#what-we-do"
                  className="sw-door-link group block rounded-2xl text-center focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80"
                >
                  <span className="sw-door-frame relative block aspect-[3/4] rounded-t-full border-4 border-[#F7C653] bg-[#FFF3CF]" data-open={open}>
                    <span className="absolute inset-x-[10%] bottom-[8%] top-[22%] grid place-items-center">
                      <CraftPicture id={craft.id} />
                    </span>
                    <span
                      className="sw-door absolute inset-0 grid place-items-center rounded-t-full shadow-[inset_0_0_0_5px_rgba(255,255,255,0.2)]"
                      style={{ backgroundColor: craft.color, transitionDelay: open ? `${i * 180}ms` : undefined }}
                      aria-hidden
                    >
                      <span className="sf-display text-5xl text-white sm:text-6xl">{i + 1}</span>
                      <span className="absolute right-[12%] top-[58%] h-3 w-3 rounded-full bg-[#F7C653]" />
                    </span>
                  </span>
                  <span className="sf-display mt-3 block text-[0.9rem] leading-tight text-white sm:text-xl">{craft.title}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
      <SnowDrift top={BG.night} bottom="#E9F4E3" flip />
    </div>
  );
}
