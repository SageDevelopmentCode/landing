"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Droplets, Footprints, Sun } from "lucide-react";
import Navbar from "../../components/Navbar";
import GardenRoot from "@/app/_garden/GardenRoot";
import GardenShell from "@/app/_garden/GardenShell";
import Countdown from "../components/workshop/Countdown";
import { LightString, SnowDrift, Snowfall } from "../components/workshop/Scenery";
import { FlyingSleigh } from "../components/workshop/SleighFinale";
import { WorkshopPill, btnBerry } from "../components/workshop/ui";
import {
  ADDRESS,
  BG,
  CRAFT_LIST,
  EVENT,
  MAPS_URL,
  loadBuddyChoice,
  snowConfetti,
  type BuddyChoice,
} from "../components/workshop/data";
import "../workshop.css";

const BRING = [
  { icon: Sun, item: "Sun hat" },
  { icon: Footprints, item: "Closed-toe shoes" },
  { icon: Droplets, item: "Water bottle" },
];

const WORKSHOP_DAY = [
  { term: "Date", value: EVENT.weekdayDate },
  { term: "Drop-off", value: EVENT.dropOff },
  { term: "Pick-up", value: EVENT.pickUp },
];

export default function WorkshopSuccessPage() {
  const [buddy, setBuddy] = useState<BuddyChoice | null>(null);

  useEffect(() => {
    const load = setTimeout(() => setBuddy(loadBuddyChoice()), 0);
    // Pops as the sleigh touches down (snowConfetti skips itself for reduced motion).
    const party = setTimeout(() => void snowConfetti({ y: 0.55 }), 2200);
    return () => {
      clearTimeout(load);
      clearTimeout(party);
    };
  }, []);

  return (
    <GardenRoot>
      <GardenShell navbar={<Navbar lightText />} announcement={false}>
        <section
          className="relative overflow-hidden pb-4 pt-40 text-center text-white lg:pt-44"
          style={{ backgroundColor: BG.night }}
        >
          <LightString className="absolute inset-x-0 top-20 lg:top-24" wire="#061A15" />
          <Snowfall />
          <div className="relative mx-auto max-w-5xl px-6">
            <WorkshopPill tone="gold">🎅🏽 Spot reserved</WorkshopPill>
            <h1 className="sf-display mt-5 text-6xl md:text-8xl">You&apos;re registered!</h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white/90 sm:text-xl">
              We&apos;ll see you {EVENT.ordinalDate} for {EVENT.title} at Sage Field. Get ready for {`${CRAFT_LIST}!`}
            </p>
          </div>
          <div className="relative mx-auto mt-8 aspect-[320/240] w-72 sm:w-96">
            {buddy && <FlyingSleigh buddy={buddy} active className="w-full" />}
          </div>
        </section>

        <SnowDrift top={BG.night} bottom={BG.snow} />

        <section className="pb-20 pt-10" style={{ backgroundColor: BG.snow }}>
          <div className="mx-auto max-w-4xl px-6">
            <div className="grid gap-6 rounded-[36px] bg-white p-7 shadow-[0_30px_60px_-35px_rgba(18,60,49,0.55)] sm:p-10 md:grid-cols-2">
              <div>
                <p className="sf-hand text-2xl text-[#8E1628]">Workshop day details</p>
                <dl className="mt-4 space-y-3">
                  {WORKSHOP_DAY.map((fact) => (
                    <div key={fact.term} className="flex items-baseline gap-2">
                      <dt className="font-extrabold text-[var(--sf-ink)]">{fact.term}</dt>
                      <span className="mb-1 flex-1 border-b-2 border-dotted border-[var(--sf-ink)]/20" aria-hidden />
                      <dd className="sf-display text-lg text-[#A81D31]">{fact.value}</dd>
                    </div>
                  ))}
                  <div className="pt-1">
                    <dt className="font-extrabold text-[var(--sf-ink)]">Where</dt>
                    <dd className="mt-0.5">
                      <a
                        href={MAPS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold text-[var(--sf-sage-deep)] underline decoration-[#F7C653] decoration-[3px] underline-offset-4"
                      >
                        {ADDRESS} ↗
                      </a>
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-[28px] bg-[#fff8ef] p-6">
                <p className="sf-hand text-2xl text-[var(--sf-sage-deep)]">Bring</p>
                <ul className="mt-3 space-y-2.5">
                  {BRING.map(({ icon: Icon, item }) => (
                    <li key={item} className="flex items-center gap-3 font-extrabold text-[var(--sf-ink)]">
                      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FFDDE1] text-[#A81D31]" aria-hidden>
                        <Icon className="h-5 w-5" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm font-bold text-[var(--sf-soft)]">Check your email for the full packing list.</p>
              </div>
            </div>

            <div className="mt-10 flex flex-col items-center gap-8">
              <Countdown className="text-center [&>div]:justify-center" />
              <Link href="/" className={btnBerry}>
                Back to Home
              </Link>
            </div>
          </div>
        </section>
      </GardenShell>
    </GardenRoot>
  );
}
