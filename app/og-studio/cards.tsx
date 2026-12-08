import type { ReactNode } from "react";
import Image from "next/image";
import { HERO_SLIDES } from "@/app/_home/content";
import { APPLY_HERO, PROGRAMS } from "@/app/apply/content";
import { HERO as TOUR_HERO } from "@/app/tour/content";
import { Leaf, Star, Sun } from "@/app/_garden/ui";
import { FRIDAY_SHARE } from "@/app/friday/share";
import FridayShareCard from "@/app/friday/components/workshop/FridayShareCard";
import { APPLY_SHARE, HOME_SHARE, TOUR_SHARE, type Share } from "@/app/lib/share-metadata";
import { ShareBrand, ShareCard, ShareHighlight, SharePill, SharePolaroid, Tape } from "./ShareCard";

function HomeCard() {
  return (
    <ShareCard background="var(--sf-cream)">
      <div className="absolute left-[64px] top-[46px] w-[660px]">
        <Image src="/assets/Logo.png" alt="" width={104} height={88} unoptimized />
        <p className="sf-hand mt-[18px] text-[52px] leading-none text-[var(--sf-sage)]">hello, friends!</p>
        <p className="sf-display mt-[8px] text-[112px] leading-[0.9]">
          Welcome to <ShareHighlight>Sage Field!</ShareHighlight>
        </p>
        <p className="mt-[46px] max-w-[580px] text-[35px] font-bold leading-[1.25] text-[var(--sf-soft)]">{HERO_SLIDES[0].description}</p>
      </div>
      <Sun className="absolute right-[430px] top-[40px] w-[104px]" />
      <SharePolaroid src="/assets/Stock3.jpg" position="50% 34%" tape="var(--sf-mint)" width={210} height={230} className="bottom-[34px] right-[266px]" style={{ rotate: "-8deg" }} />
      <SharePolaroid src="/assets/Stock1.jpg" position="43% 50%" tape="var(--sf-butter)" width={300} height={370} className="right-[46px] top-[62px]" style={{ rotate: "5deg" }} />
    </ShareCard>
  );
}

function ApplyCard() {
  return (
    <ShareCard background="var(--sf-peach)">
      <div className="absolute left-[64px] top-[58px] w-[680px]">
        <SharePill className="bg-white text-[#a84c41]">📝 {APPLY_HERO.badge}</SharePill>
        <p className="sf-display mt-[26px] text-[124px] leading-[0.9]">
          {APPLY_HERO.headingBefore} <ShareHighlight>{APPLY_HERO.headingHighlight}</ShareHighlight>
        </p>
      </div>
      <ShareBrand />
      <SharePolaroid src="/assets/Stock7.jpg" position="50% 72%" tape="var(--sf-sky)" width={290} height={250} className="right-[130px] top-[46px]" style={{ rotate: "-6deg" }} />
      <div className="absolute bottom-[40px] right-[48px] w-[440px] bg-[var(--sf-butter)] px-[34px] pb-[28px] pt-[38px] shadow-[0_26px_50px_-22px_rgba(43,42,38,0.55)]" style={{ rotate: "3deg" }}>
        <Tape color="var(--sf-coral)" />
        <p className="sf-hand max-w-[290px] text-[43px] leading-[1.05]">{PROGRAMS["school-year"].title}</p>
        <div className="my-[16px] border-t-[4px] border-dashed border-[var(--sf-ink)]/20" />
        <p className="sf-hand whitespace-nowrap text-[43px] leading-[1.05]">Homeschool Drop-In</p>
      </div>
    </ShareCard>
  );
}

function TourCard() {
  return (
    <ShareCard background="var(--sf-mint)">
      <div className="absolute left-[64px] top-[54px] w-[680px]">
        <SharePill className="bg-white text-[var(--sf-sage-deep)]">🌿 Book a Private Tour</SharePill>
        <p className="sf-display mt-[24px] text-[108px] leading-[0.92]">
          {TOUR_HERO.before} <ShareHighlight>{TOUR_HERO.highlight}</ShareHighlight>
        </p>
      </div>
      <ShareBrand />
      <Leaf className="absolute right-[436px] top-[40px] w-[76px]" />
      <Star className="absolute bottom-[36px] right-[40px] w-[56px]" />
      <SharePolaroid src={TOUR_HERO.image} position="50% 40%" tape="var(--sf-lav)" width={340} height={400} className="right-[60px] top-[48px]" style={{ rotate: "4deg" }} />
      <p className="absolute bottom-[44px] right-[124px] whitespace-nowrap rounded-[22px] bg-[var(--sf-sage-deep)] px-[32px] py-[18px] text-[38px] font-extrabold leading-tight text-white shadow-[0_8px_0_0_#33463b]" style={{ rotate: "-4deg" }}>
        Free · Private · 45 minutes
      </p>
    </ShareCard>
  );
}

/** Every link preview, keyed by its export name (`npm run og:export <key>`). */
export const SHARE_CARDS: Record<string, { share: Share; card: ReactNode }> = {
  home: { share: HOME_SHARE, card: <HomeCard /> },
  friday: { share: FRIDAY_SHARE, card: <FridayShareCard /> },
  apply: { share: APPLY_SHARE, card: <ApplyCard /> },
  tour: { share: TOUR_SHARE, card: <TourCard /> },
};
