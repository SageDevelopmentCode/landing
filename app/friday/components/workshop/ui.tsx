/** Berry toy button: the action color for this page (Garden shape, workshop paint). */
export const btnBerry =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#C8283C] px-7 py-4 text-base font-extrabold text-white shadow-[0_6px_0_0_#8E1628] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_0_0_#8E1628] active:translate-y-1 active:shadow-[0_2px_0_0_#8E1628] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8283C]/40 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-[0_6px_0_0_#8E1628]";

/** Same button for dark (night sky) sections. */
export const btnGold =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#F7C653] px-7 py-4 text-base font-extrabold text-[#3A2500] shadow-[0_6px_0_0_#B5821B] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_0_0_#B5821B] active:translate-y-1 active:shadow-[0_2px_0_0_#B5821B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F7C653]/50 cursor-pointer";

export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-white/60 px-7 py-[14px] text-base font-extrabold text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white/10 active:translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/40 cursor-pointer";

const TONES = {
  berry: "bg-[#FFD3D9] text-[#8E1628]",
  pine: "bg-[#CFEBDA] text-[#17513C]",
  gold: "bg-[#F7C653] text-[#4A3200]",
  ginger: "bg-white text-[#85471A]",
  night: "bg-white/12 text-white",
} as const;

export function WorkshopPill({
  children,
  tone = "berry",
  className = "",
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** Wrapped present, used on the conveyor belt, in the sack and around the scenery. */
export function Present({
  color,
  ribbon = "#F7C653",
  className = "",
  style,
}: {
  color: string;
  ribbon?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg viewBox="0 0 80 84" className={className} style={style} aria-hidden>
      <path d="M40 22 C24 2 8 10 20 21 C26 26 34 24 40 22 C56 2 72 10 60 21 C54 26 46 24 40 22 Z" fill={ribbon} stroke="#000" strokeOpacity="0.12" strokeWidth="1.5" />
      <rect x="9" y="34" width="62" height="48" rx="6" fill={color} />
      <rect x="9" y="34" width="62" height="9" fill="#000" opacity="0.14" />
      <rect x="4" y="22" width="72" height="17" rx="6" fill={color} />
      <rect x="4" y="22" width="72" height="6" rx="3" fill="#fff" opacity="0.2" />
      <rect x="33" y="22" width="14" height="60" fill={ribbon} />
    </svg>
  );
}
