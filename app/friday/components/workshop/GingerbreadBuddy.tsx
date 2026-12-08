import type { Felt, OutfitId } from "./data";

/** Pieces that get sewn on, in order (the sign-up form adds one per finished step). */
export const BUDDY_PARTS = ["stitches", "eyes", "smile", "buttons", "icing", "outfit"] as const;
export type BuddyPart = (typeof BUDDY_PARTS)[number];

const BODY =
  "M98 116 C84 116 62 112 48 111 C24 109 22 143 46 147 C64 150 80 149 86 156 C88 180 80 204 66 226 C54 248 88 264 100 247 C108 233 112 218 120 218 C128 218 132 233 140 247 C152 264 186 248 174 226 C160 204 152 180 154 156 C160 149 176 150 194 147 C218 143 216 109 192 111 C178 112 156 116 142 116 Z";

/**
 * The page mascot: a hand-stitched felt gingerbread man. Pure SVG + CSS
 * (see workshop.css), so it renders its finished look without JavaScript.
 */
export default function GingerbreadBuddy({
  felt,
  outfit = "none",
  parts = BUDDY_PARTS,
  dancing = false,
  className = "",
}: {
  felt: Felt;
  outfit?: OutfitId;
  parts?: readonly BuddyPart[];
  dancing?: boolean;
  className?: string;
}) {
  const has = (part: BuddyPart) => parts.includes(part);
  const worn = has("outfit") ? outfit : "none";

  return (
    <svg viewBox="0 0 240 280" className={`sw-buddy${dancing ? " sw-dancing" : ""} ${className}`} aria-hidden>
      <ellipse cx="120" cy="270" rx="66" ry="7" fill="#000" opacity="0.16" />
      <g className="sw-buddy-all">
        {/* Dark felt edge, then the felt itself */}
        <g fill={felt.edge} stroke={felt.edge} strokeWidth="21" strokeLinejoin="round">
          <path d={BODY} />
          <circle cx="120" cy="72" r="42" />
        </g>
        <path d={BODY} fill={felt.felt} stroke={felt.felt} strokeWidth="14" strokeLinejoin="round" />
        {has("stitches") && (
          <path className="sw-pop" d={BODY} fill="none" stroke={felt.icing} strokeWidth="2.6" strokeDasharray="7 6" strokeLinecap="round" opacity="0.85" />
        )}

        {has("icing") && (
          <g className="sw-pop" fill="none" stroke={felt.icing} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M62 107 l-5 8 l7 8 l-7 8 l7 8 l-5 8" />
            <path d="M178 107 l5 8 l-7 8 l7 8 l-7 8 l5 8" />
            <path d="M68 214 l9 4 l5 7 l9 -1 l5 8 l8 1" />
            <path d="M172 214 l-9 4 l-5 7 l-9 -1 l-5 8 l-8 1" />
          </g>
        )}

        {has("buttons") &&
          [148, 172, 196].map((cy, i) => (
            <g key={cy} className="sw-pop" style={{ animationDelay: `${i * 90}ms` }}>
              <circle cx="120" cy={cy + 1.5} r="8" fill="#000" opacity="0.18" />
              <circle cx="120" cy={cy} r="8" fill={felt.accent} />
              <path d={`M117 ${cy - 3} L123 ${cy + 3} M123 ${cy - 3} L117 ${cy + 3}`} stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ))}

        {worn === "scarf" && (
          <g className="sw-pop">
            <path d="M138 126 L152 172 L135 177 L125 130 Z" fill="#A81D31" />
            <path d="M137 177 l1 9 M143 175 l2 9 M149 173 l3 8" stroke="#A81D31" strokeWidth="3" strokeLinecap="round" />
            <path d="M80 110 Q120 130 160 110 L163 126 Q120 148 77 126 Z" fill="#C8283C" />
            <path d="M92 117 l-3 15 M106 121 l-2 16 M134 121 l2 16 M148 117 l3 15" stroke="#fff" strokeWidth="5" opacity="0.9" />
          </g>
        )}

        <g className="sw-buddy-head">
          <circle cx="120" cy="72" r="49" fill={felt.felt} />
          {has("stitches") && (
            <circle className="sw-pop" cx="120" cy="72" r="42" fill="none" stroke={felt.icing} strokeWidth="2.6" strokeDasharray="7 6" strokeLinecap="round" opacity="0.85" />
          )}

          {has("eyes") && (
            <g className="sw-pop">
              <g className="sw-eyes">
                <circle cx="104" cy="68" r="6.5" fill="#2b2a26" />
                <circle cx="136" cy="68" r="6.5" fill="#2b2a26" />
                <circle cx="106.4" cy="65.6" r="2.2" fill="#fff" />
                <circle cx="138.4" cy="65.6" r="2.2" fill="#fff" />
              </g>
            </g>
          )}
          {has("smile") && (
            <g className="sw-pop">
              <circle cx="93" cy="83" r="7" fill="#F0637A" opacity="0.55" />
              <circle cx="147" cy="83" r="7" fill="#F0637A" opacity="0.55" />
              <path d="M104 84 Q120 101 136 84" fill="none" stroke={felt.icing} strokeWidth="5" strokeLinecap="round" />
            </g>
          )}

          {worn === "hat" && (
            <g className="sw-pop">
              <path d="M78 42 C84 2 124 -14 158 6 C176 17 184 32 186 48 C174 40 166 38 158 40 L164 42 Z" fill="#C8283C" />
              <path d="M128 8 C148 12 160 24 164 40" fill="none" stroke="#8E1628" strokeWidth="3" opacity="0.5" strokeLinecap="round" />
              <circle cx="186" cy="54" r="12" fill="#fff" />
              <circle cx="182" cy="50" r="5" fill="#E8F1F2" />
              <rect x="70" y="30" width="100" height="21" rx="10.5" fill="#fff" />
              <path d="M82 43 q6 4 12 0 M108 44 q6 4 12 0 M134 43 q6 4 12 0" stroke="#D7E4E6" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            </g>
          )}
          {worn === "earmuffs" && (
            <g className="sw-pop">
              <path d="M70 66 C70 4 170 4 170 66" fill="none" stroke="#F7C653" strokeWidth="8" strokeLinecap="round" />
              <circle cx="70" cy="74" r="17" fill="#C8283C" />
              <circle cx="170" cy="74" r="17" fill="#C8283C" />
              <circle cx="66" cy="69" r="6" fill="#fff" opacity="0.35" />
              <circle cx="166" cy="69" r="6" fill="#fff" opacity="0.35" />
            </g>
          )}
          {worn === "bowtie" && (
            <g className="sw-pop">
              <path d="M120 124 L92 110 Q87 124 92 138 Z" fill="#1F6B4F" />
              <path d="M120 124 L148 110 Q153 124 148 138 Z" fill="#1F6B4F" />
              <path d="M98 118 l10 4 M98 130 l10 -4 M142 118 l-10 4 M142 130 l-10 -4" stroke="#F7C653" strokeWidth="2.6" strokeLinecap="round" />
              <rect x="112" y="115" width="16" height="18" rx="6" fill="#F7C653" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
