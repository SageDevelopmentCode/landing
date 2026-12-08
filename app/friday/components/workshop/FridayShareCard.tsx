import { ShareBrand, ShareCard, SharePill } from "@/app/og-studio/ShareCard";
import { FUN_FRIDAY_DROPIN_CENTS } from "@/shared/billing/school-year";
import GingerbreadBuddy from "./GingerbreadBuddy";
import { LightString } from "./Scenery";
import { WorkshopWindow } from "./WorkshopHero";
import { DEFAULT_BUDDY, EVENT, feltFor } from "./data";
import "../../workshop.css";

/** Scattered flakes, kept off the words on the left. */
const SNOW = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  y: (i * 53 + 7) % 100,
  size: 5 + ((i * 7) % 8),
  opacity: 0.35 + ((i * 3) % 5) / 10,
})).filter(({ x, y }) => x > 57 || y < 12);

/** Link-preview image for the workshop Friday (exported by `npm run og:export friday`). */
export default function FridayShareCard() {
  return (
    <ShareCard background="linear-gradient(#0B2A22,#123C31 55%)" className="text-white">
      <svg viewBox="0 0 1200 260" className="absolute inset-x-0 bottom-0" aria-hidden>
        <path d="M0 110 C220 20 420 50 600 120 C780 190 980 40 1200 100 V260 H0 Z" fill="#1A5040" />
        <path d="M0 180 C260 100 480 140 700 190 C900 230 1050 140 1200 170 V260 H0 Z" fill="#23614E" />
      </svg>
      {/* Still snow: the page's Snowfall is hidden for reduced motion, which the export uses. */}
      {SNOW.map(({ x, y, size, opacity }) => (
        <span key={`${x}-${y}`} className="absolute rounded-full bg-white" style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, opacity }} />
      ))}
      <LightString className="absolute inset-x-0 top-0" wire="#061A15" />

      <div className="absolute left-[64px] top-[78px]">
        <SharePill className="bg-[#F7C653] text-[#0B2A22]">
          🎅🏽 Field Friday · {EVENT.shortDate}
        </SharePill>
        <p className="sf-display mt-[18px] text-[106px] leading-[0.9]">
          <span className="block">Santa’s</span>
          <span className="block text-[#F7C653]">Workshop</span>
          <span className="block">Adventures</span>
        </p>
        <p className="mt-[24px] text-[38px] font-extrabold leading-none">
          Ages {EVENT.ages} · ${FUN_FRIDAY_DROPIN_CENTS / 100} per child
        </p>
      </div>
      <ShareBrand className="!bottom-[26px]" />

      <div className="absolute bottom-[16px] right-[36px] h-[509px] w-[520px]">
        <div className="absolute inset-[12%] rounded-full bg-[#F9BF5E]/50 blur-3xl" />
        <svg viewBox="0 0 480 470" className="absolute inset-0" aria-hidden>
          <path d="M240 60 L424 156 H56 Z" fill="#6B3F25" />
        </svg>
        <WorkshopWindow />
        <GingerbreadBuddy felt={feltFor(DEFAULT_BUDDY.feltIndex)} outfit={DEFAULT_BUDDY.outfit} className="absolute bottom-[11.5%] left-[26%] w-[48%]" />
      </div>
    </ShareCard>
  );
}
