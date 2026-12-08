import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { Squiggle } from "@/app/_garden/ui";

/** The 1200×630 canvas every link-preview image is drawn on. */
export function ShareCard({ children, background, className = "" }: { children: ReactNode; background: string; className?: string }) {
  return (
    <div data-share-card className={`relative h-[630px] w-[1200px] shrink-0 overflow-hidden ${className}`} style={{ background }}>
      {children}
    </div>
  );
}

/** Logo and name, pinned to the bottom left. */
export function ShareBrand({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute bottom-[38px] left-[64px] flex items-center gap-[14px] ${className}`}>
      <Image src="/assets/Logo.png" alt="" width={64} height={54} unoptimized />
      <span className="sf-display text-[36px] leading-none">Sage Field</span>
    </div>
  );
}

export function SharePill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-[26px] py-[9px] text-[33px] font-extrabold leading-tight ${className}`}>{children}</span>;
}

/** Coral words with the butter squiggle underneath. */
export function ShareHighlight({ children, squiggle = "var(--sf-butter)" }: { children: ReactNode; squiggle?: string }) {
  return (
    <span className="relative isolate inline-block whitespace-nowrap text-[var(--sf-coral-deep)]">
      <span className="absolute -bottom-[18px] left-0 z-0 w-full">
        <Squiggle className="w-full" color={squiggle} />
      </span>
      <span className="relative z-10">{children}</span>
    </span>
  );
}

export function Tape({ color }: { color: string }) {
  return <span className="absolute -top-[18px] left-1/2 z-10 h-[38px] w-[120px] -translate-x-1/2 -rotate-3 rounded-sm opacity-90" style={{ background: color }} />;
}

export function SharePolaroid({
  src,
  tape,
  width,
  height,
  position = "center",
  className = "",
  style,
}: {
  src: string;
  tape: string;
  /** Photo size in px, without the white frame. */
  width: number;
  height: number;
  /** CSS object-position for the crop. */
  position?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`absolute bg-white p-[16px] pb-[54px] shadow-[0_26px_50px_-22px_rgba(43,42,38,0.55)] ${className}`} style={style}>
      <Tape color={tape} />
      <div className="relative overflow-hidden rounded-[3px]" style={{ width, height }}>
        <Image src={src} alt="" fill unoptimized loading="eager" className="object-cover" style={{ objectPosition: position }} />
      </div>
    </div>
  );
}
