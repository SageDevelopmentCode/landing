"use client";

import Image from "next/image";
import { Marquee } from "@/app/_garden/motion";
import { BG, PHOTOS } from "./data";

const TILTS = [-3, 2, -2, 3, -2.5];
const CLIPS = ["#C8283C", "#1F6B4F", "#F7C653", "#2F6F96"];

/** Real Sage Field makers, clipped to a moving line. */
export default function PhotoLights() {
  return (
    <section className="py-10 lg:py-14" style={{ backgroundColor: BG.snow }} aria-label="Photos of students making things at Sage Field">
      <p className="sf-hand mb-4 text-center text-2xl text-[#8E1628] sm:text-3xl">our little elves are always making something</p>
      <div className="relative">
        <span className="absolute inset-x-0 top-[26px] h-[3px] bg-[#7A4A2C]/60" aria-hidden />
        <Marquee duration={55} trackClassName="pb-8 pt-5">
          {PHOTOS.map(({ src, alt }, i) => (
            <figure
              key={src}
              className="sf-polaroid relative mx-3 w-48 shrink-0 origin-top transition-transform duration-300 hover:!rotate-0 hover:scale-[1.04] sm:mx-4 sm:w-60"
              style={{ rotate: `${TILTS[i % TILTS.length]}deg`, marginTop: 14 }}
            >
              <span
                className="absolute -top-4 left-1/2 z-10 h-9 w-3.5 -translate-x-1/2 rounded-[4px] shadow-[inset_0_-10px_0_rgba(0,0,0,0.16)]"
                style={{ backgroundColor: CLIPS[i % CLIPS.length] }}
                aria-hidden
              />
              <div className="relative aspect-[4/5] overflow-hidden rounded-[3px]">
                <Image src={src} alt={alt} fill className="object-cover" sizes="(max-width: 640px) 192px, 240px" />
              </div>
            </figure>
          ))}
        </Marquee>
      </div>
    </section>
  );
}
