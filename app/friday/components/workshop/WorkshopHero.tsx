"use client";

import { Draw, Arrow } from "@/app/_garden/ui";
import { Magnetic } from "@/app/_garden/motion";
import { useReplay } from "../thankful/hooks";
import Countdown from "./Countdown";
import GingerbreadBuddy from "./GingerbreadBuddy";
import { LightString, Snowfall } from "./Scenery";
import { EVENT, FELTS, OUTFITS, feltFor, type BuddyChoice } from "./data";
import { WorkshopPill, btnGhost, btnGold } from "./ui";

const BUBBLES = ["Ho ho hello!", "Let’s make slime!", "I’m felt-tastic!", "Paint with me!", "See you Friday!"];

/** The lit-up workshop window behind the buddy: shelves of toys, snowy roof and a workbench. */
export function WorkshopWindow() {
  return (
    <svg viewBox="0 0 480 470" className="absolute inset-0 h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="sw-lamp" cx="50%" cy="34%" r="75%">
          <stop offset="0" stopColor="#FFE9A8" />
          <stop offset="0.55" stopColor="#F9BF5E" />
          <stop offset="1" stopColor="#D98236" />
        </radialGradient>
      </defs>
      {/* Wall and chimney */}
      <rect x="338" y="18" width="50" height="92" rx="4" fill="#8E3A2E" />
      <path d="M338 44 h50 M338 66 h50 M356 22 v22 M372 44 v22" stroke="#6E2A21" strokeWidth="3" />
      <rect x="330" y="10" width="66" height="18" rx="9" fill="#fff" />
      <path d="M48 150 H432 V440 H48 Z" fill="#6B3F25" />
      {[190, 230, 270, 310, 350, 390].map((y) => (
        <path key={y} d={`M48 ${y} H432`} stroke="#55301A" strokeWidth="3" />
      ))}
      {/* Window */}
      <path d="M92 412 V232 C92 152 154 108 240 108 C326 108 388 152 388 232 V412 Z" fill="#3F2413" />
      <path d="M106 402 V234 C106 164 162 122 240 122 C318 122 374 164 374 234 V402 Z" fill="url(#sw-lamp)" />
      {/* Shelves of toys */}
      <g>
        <rect x="108" y="262" width="66" height="8" fill="#85512F" />
        <rect x="306" y="262" width="66" height="8" fill="#85512F" />
        <rect x="116" y="236" width="24" height="26" rx="3" fill="#C8283C" />
        <path d="M128 236 v26" stroke="#F7C653" strokeWidth="5" />
        <circle cx="156" cy="250" r="12" fill="#1F6B4F" />
        <path d="M145 250 h22" stroke="#fff" strokeWidth="4" />
        <rect x="314" y="246" width="30" height="16" rx="3" fill="#2F6F96" />
        <rect x="330" y="234" width="12" height="14" rx="2" fill="#2F6F96" />
        <circle cx="321" cy="263" r="5" fill="#2b2a26" />
        <circle cx="337" cy="263" r="5" fill="#2b2a26" />
        <path d="M352 262 l8 -30 l8 30 Z" fill="#1F6B4F" />
        <circle cx="360" cy="231" r="4" fill="#F7C653" />
      </g>
      {/* Hanging lamp */}
      <path d="M240 122 V144" stroke="#3F2413" strokeWidth="4" />
      <path d="M214 160 Q240 128 266 160 Z" fill="#C8283C" />
      <circle className="sw-glow" cx="240" cy="166" r="44" fill="#FFF6D2" />
      {/* Snowy roof */}
      <path d="M240 34 L466 158 C472 170 462 178 450 174 L240 72 L30 174 C18 178 8 170 14 158 Z" fill="#fff" />
      <path
        d="M30 174 C36 190 50 190 54 170 C60 184 74 180 76 158 M404 158 C408 182 420 184 426 170 C430 190 444 190 450 174"
        fill="#fff"
        stroke="#fff"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {/* Workbench and its tools */}
      <rect x="20" y="404" width="440" height="30" rx="8" fill="#A76A3E" />
      <rect x="20" y="404" width="440" height="9" rx="4.5" fill="#C98A58" />
      <rect x="46" y="434" width="26" height="36" fill="#85512F" />
      <rect x="408" y="434" width="26" height="36" fill="#85512F" />
      <g>
        <rect x="62" y="372" width="38" height="33" rx="5" fill="#fff" />
        <path d="M62 388 q10 -8 19 0 t19 0 V400 q0 5 -5 5 H67 q-5 0 -5 -5 Z" fill="#C8283C" />
        <path d="M74 372 L64 338 M86 372 L92 334" stroke="#C98A58" strokeWidth="5" strokeLinecap="round" />
        <path d="M60 340 q2 -14 8 -14 q4 8 0 13 Z M88 336 q2 -14 8 -13 q4 8 -1 13 Z" fill="#1F6B4F" />
      </g>
      <g>
        <rect x="384" y="374" width="34" height="30" rx="4" fill="#1F6B4F" />
        <path d="M384 382 h34 M384 389 h34 M384 396 h34" stroke="#5FAE84" strokeWidth="2.5" />
        <rect x="379" y="368" width="44" height="7" rx="3" fill="#E9C9A2" />
        <rect x="379" y="401" width="44" height="7" rx="3" fill="#E9C9A2" />
      </g>
    </svg>
  );
}

export default function WorkshopHero({
  buddy,
  onBuddyChange,
  onReserve,
  price,
}: {
  buddy: BuddyChoice;
  onBuddyChange: (next: BuddyChoice) => void;
  onReserve: () => void;
  price: number;
}) {
  const dance = useReplay(1900);
  const felt = feltFor(buddy.feltIndex);

  const change = (patch: Partial<BuddyChoice>) => {
    onBuddyChange({ ...buddy, ...patch });
    dance.play();
  };

  const specs = [
    { term: "Date", value: EVENT.longDate },
    { term: "Drop-off", value: EVENT.dropOff },
    { term: "Pick-up", value: EVENT.pickUp },
    { term: "Ages", value: EVENT.ages },
    { term: "Entry", value: `$${price} per child` },
  ];

  return (
    <section className="relative overflow-hidden bg-[linear-gradient(#0B2A22,#123C31_55%)] pb-24 pt-28 text-white lg:pt-36">
      {/* Moon and far hills */}
      <div className="pointer-events-none absolute left-[38%] top-48 hidden h-24 w-24 rounded-full bg-[#FFF3CF] shadow-[0_0_90px_30px_rgba(255,243,207,0.28)] lg:block" aria-hidden />
      <svg viewBox="0 0 1440 320" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-72 w-full" aria-hidden>
        <path d="M0 150 C220 40 420 60 640 160 C860 250 1100 60 1440 130 V320 H0 Z" fill="#1A5040" />
        <path d="M0 230 C260 140 520 180 760 240 C1010 300 1230 180 1440 220 V320 H0 Z" fill="#23614E" />
      </svg>
      <LightString className="absolute inset-x-0 top-20 lg:top-24" wire="#061A15" />
      <Snowfall />

      <div className="relative mx-auto grid max-w-7xl gap-x-12 gap-y-12 px-6 pt-10 sm:px-10 lg:grid-cols-[1.05fr_1fr] lg:px-16">
        <div className="lg:col-start-1 lg:row-start-1">
          <WorkshopPill tone="gold">🎅🏽 Field Friday · {EVENT.shortDate} · Limited spots</WorkshopPill>
          <h1 className="sf-display mt-6 text-[3.35rem] leading-[0.92] sm:text-7xl lg:text-[5.9rem]">
            <span className="block">Santa’s</span>{" "}
            <span className="block text-[#F7C653]">Workshop</span>{" "}
            <span className="block">Adventures</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-white/90 sm:text-xl">
            Swirl peppermint slime, paint ornaments, and stitch up felt gingerbread men on one merry, messy Friday at
            Sage Field.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Magnetic>
              <button type="button" onClick={onReserve} className={btnGold}>
                Reserve a Spot · ${price} →
              </button>
            </Magnetic>
            <a href="#what-we-do" className={btnGhost}>
              Try the Crafts ↓
            </a>
          </div>
        </div>

        {/* Workshop + buddy builder */}
        <div className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="relative mx-auto aspect-[480/470] w-full max-w-[500px]">
            <div className="sw-glow pointer-events-none absolute inset-[12%] rounded-full bg-[#F9BF5E]/50 blur-3xl" aria-hidden />
            <WorkshopWindow />
            <button
              type="button"
              onClick={dance.play}
              aria-label="Make your gingerbread buddy dance"
              className="group absolute bottom-[11.5%] left-1/2 w-[46%] -translate-x-1/2 cursor-pointer rounded-[40px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/70"
            >
              <GingerbreadBuddy
                felt={felt}
                outfit={buddy.outfit}
                dancing={dance.on}
                className="w-full transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </button>
            <div className="pointer-events-none absolute right-0 top-[22%]" aria-live="polite">
              {dance.on && (
                <span
                  key={dance.n}
                  className="sw-bubble sf-hand relative block origin-bottom-left rounded-2xl border-2 border-[var(--sf-ink)] bg-white px-4 py-2 text-2xl text-[var(--sf-ink)] shadow-[0_4px_0_0_var(--sf-ink)]"
                >
                  {BUBBLES[(dance.n - 1) % BUBBLES.length]}
                  <span className="absolute -bottom-2 left-5 h-4 w-4 rotate-45 border-b-2 border-r-2 border-[var(--sf-ink)] bg-white" />
                </span>
              )}
            </div>
            <div className="pointer-events-none absolute -left-4 top-[4%] hidden sm:block" aria-hidden>
              <p className="sf-hand -rotate-6 text-2xl text-[#F7C653]">tap me, I dance!</p>
              <Draw className="ml-14 block">
                <Arrow className="h-12 w-16" color="#F7C653" />
              </Draw>
            </div>
          </div>

          <div className="relative mx-auto -mt-3 max-w-[480px] rounded-[28px] bg-white p-5 text-[var(--sf-ink)] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.7)] sm:p-6">
            <p className="sf-display text-xl">Dress up your gingerbread buddy</p>
            <p id="sw-felt-label" className="mt-3 text-sm font-extrabold text-[var(--sf-soft)]">
              Felt: <span className="text-[#8E1628]">{felt.name}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-3" role="group" aria-labelledby="sw-felt-label">
              {FELTS.map((option, i) => {
                const on = buddy.feltIndex === i;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={on}
                    aria-label={option.name}
                    title={option.name}
                    onClick={() => change({ feltIndex: i })}
                    className={`grid h-11 w-11 cursor-pointer place-items-center rounded-full border-[3px] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8283C]/40 ${
                      on ? "scale-110 border-[var(--sf-ink)] shadow-[0_4px_0_0_var(--sf-ink)]" : "border-white shadow-[0_2px_8px_rgba(43,42,38,0.3)]"
                    }`}
                    style={{ backgroundColor: option.felt }}
                  >
                    <span className="h-7 w-7 rounded-full border-2 border-dashed" style={{ borderColor: option.icing }} aria-hidden />
                  </button>
                );
              })}
            </div>
            <p id="sw-outfit-label" className="mt-4 text-sm font-extrabold text-[var(--sf-soft)]">
              Outfit
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="sw-outfit-label">
              {OUTFITS.map((option) => {
                const on = buddy.outfit === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => change({ outfit: option.id })}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border-2 px-3.5 text-sm font-extrabold transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8283C]/40 ${
                      on
                        ? "border-[var(--sf-ink)] bg-[#F7C653] shadow-[0_3px_0_0_var(--sf-ink)]"
                        : "border-[var(--sf-ink)]/15 bg-[#F3F9F8] text-[var(--sf-soft)] hover:border-[var(--sf-ink)]/40"
                    }`}
                  >
                    <span aria-hidden>{option.emoji}</span>
                    {option.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Gift-tag facts */}
        <div className="lg:col-start-1 lg:row-start-2 lg:self-end">
          <div
            className="relative rounded-[28px] bg-[#fff8ef] p-6 pt-8 text-[var(--sf-ink)] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.7)] sm:p-8"
            style={{ rotate: "-1.2deg" }}
          >
            <span className="absolute left-1/2 top-3 h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-[#E0AC3B] bg-[#123C31]" aria-hidden />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              {specs.map((spec) => (
                <div key={spec.term}>
                  <dt className="text-sm font-extrabold text-[#A81D31]">{spec.term}</dt>
                  <dd className="sf-display mt-0.5 text-xl">{spec.value}</dd>
                </div>
              ))}
            </dl>
            <div className="my-5 border-t-2 border-dashed border-[var(--sf-ink)]/15" aria-hidden />
            <Countdown />
          </div>
        </div>
      </div>
    </section>
  );
}
