import GingerbreadBuddy from "./GingerbreadBuddy";
import { feltFor, type BuddyChoice } from "./data";
import { Present } from "./ui";

/** CSS-only snowfall (hidden for reduced motion). Deterministic so SSR matches. */
export function Snowfall({ count = 36, className = "" }: { count?: number; className?: string }) {
  return (
    <div className={`sw-snow ${className}`} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={i % 2 ? "hidden md:block" : undefined}
          style={
            {
              "--x": `${(i * 37 + 11) % 100}%`,
              "--s": `${3 + ((i * 7) % 7)}px`,
              "--dur": `${9 + ((i * 5) % 11)}s`,
              "--delay": `${-((i * 13) % 19)}s`,
              "--drift": `${(i % 2 ? 1 : -1) * (20 + ((i * 17) % 60))}px`,
              "--o": 0.45 + ((i * 3) % 5) / 10,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

const BULBS = ["#F7C653", "#FF6B7C", "#7FD6A6", "#8FD0F5"];

/** Draped string of twinkling bulbs across the full width of its container. */
export function LightString({ className = "", wire = "#0B2A22" }: { className?: string; wire?: string }) {
  return (
    <div className={`pointer-events-none flex overflow-hidden ${className}`} aria-hidden>
      {Array.from({ length: 16 }).map((_, i) => (
        <svg key={i} viewBox="0 0 160 62" className="h-[62px] w-40 shrink-0">
          <path d="M0 4 Q80 58 160 4" fill="none" stroke={wire} strokeWidth="3" />
          {[
            [32, 19, 14],
            [80, 31, 0],
            [128, 19, -14],
          ].map(([x, y, r], j) => {
            const color = BULBS[(i * 3 + j) % BULBS.length];
            return (
              <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
                <g className="sw-twinkle" style={{ animationDelay: `${((i * 3 + j) % 5) * -0.55}s` }}>
                  <circle cx="0" cy="14" r="15" fill={color} opacity="0.25" />
                  <path d="M0 5 C9 8 9 20 0 26 C-9 20 -9 8 0 5 Z" fill={color} />
                  <path d="M-3 11 Q-4 15 -2 18" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.75" />
                </g>
                <rect x="-4" y="-2" width="8" height="8" rx="2" fill={wire} />
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}

/** Snowdrift edge between two solid section colors. */
export function SnowDrift({ top, bottom, flip = false }: { top: string; bottom: string; flip?: boolean }) {
  return (
    <div className="relative -my-px h-14 overflow-hidden sm:h-20" style={{ background: `linear-gradient(${top} 90%, ${bottom} 90%)` }} aria-hidden>
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        style={flip ? { transform: "scaleX(-1)" } : undefined}
      >
        <path d="M0 46 C140 6 300 8 450 40 C590 70 700 68 840 38 C1000 4 1150 10 1270 36 C1340 52 1400 54 1440 44 L1440 81 L0 81 Z" fill={bottom} />
      </svg>
    </div>
  );
}

/** Peppermint-stick edge between two sections. */
export function CandyStripe() {
  return <div className="sw-candy relative z-10 h-5" aria-hidden />;
}

/** The sleigh, with your buddy on board. */
export function Sleigh({ buddy, dancing = false, className = "" }: { buddy: BuddyChoice; dancing?: boolean; className?: string }) {
  return (
    <div className={`relative aspect-[320/240] ${className}`} aria-hidden>
      <Present color="#1F6B4F" className="absolute left-[19%] top-[24%] w-[17%] -rotate-12" />
      <Present color="#FFB9C3" ribbon="#C8283C" className="absolute left-[28%] top-[33%] w-[15%] rotate-6" />
      <GingerbreadBuddy
        felt={feltFor(buddy.feltIndex)}
        outfit={buddy.outfit}
        dancing={dancing}
        className="absolute left-[40%] top-[2%] w-[38%]"
      />
      <svg viewBox="0 0 320 240" className="absolute inset-0 h-full w-full overflow-visible">
        <path d="M30 226 L252 226 C292 226 306 200 292 184 C282 174 268 182 274 192" fill="none" stroke="#F7C653" strokeWidth="9" strokeLinecap="round" />
        <path d="M86 196 L80 224 M214 196 L222 224" stroke="#D9A02F" strokeWidth="8" strokeLinecap="round" />
        <path d="M38 92 C22 86 16 108 32 112 C30 152 40 200 88 202 L212 202 C262 200 284 160 272 118 C262 132 244 142 214 142 L110 142 C78 142 66 110 38 92 Z" fill="#C8283C" />
        <path d="M44 150 C52 182 70 190 92 190 L210 190 C238 189 256 174 264 152" fill="none" stroke="#F7C653" strokeWidth="5" strokeLinecap="round" />
        <path d="M112 142 L214 142 C244 142 262 132 272 118" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
        <path d="M38 92 C66 110 78 142 110 142" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" />
        <path d="M152 157 l4 8 9 1 -6 6 1 9 -8 -4 -8 4 1 -9 -6 -6 9 -1 Z" fill="#F7C653" />
      </svg>
    </div>
  );
}
