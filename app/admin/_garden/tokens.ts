/**
 * Garden values behind the legacy `design-system.ts` names.
 *
 * Big legacy pages (Budget, Payroll) style thousands of elements with inline `colors.*`, `radius.*`
 * and `shadows.*`. Importing these instead (`import { gardenColors as colors, gardenRadius as radius,
 * gardenShadows as shadows } from "../_garden/tokens"`) moves every one of them onto the Garden palette
 * without touching the logic. It is a bridge, not the target: new or rebuilt UI uses the kit and
 * Tailwind token classes (`text-[var(--sf-ink)]`, `TINT_PILL`, …). Keys match `cssColors` exactly.
 *
 * SVG presentation attributes don't resolve `var()` in every browser, so `chart` stays hex.
 */

const line = "rgba(43,42,38,0.08)";

export const gardenColors = {
  bg: "var(--sf-cream)",
  surface: "#ffffff",
  elevated: "var(--sf-cream)",
  border: line,
  borderStrong: "rgba(43,42,38,0.16)",
  borderHover: "rgba(43,42,38,0.24)",
  accent: "var(--sf-sage-deep)",
  accentBright: "var(--sf-sage)",
  accentLight: "var(--sf-mint)",
  accentMid: "var(--sf-sage)",
  accentDark: "var(--sf-sage-deep)",
  accentGlow: "rgba(107,148,116,0.25)",
  textPrimary: "var(--sf-ink)",
  textSecondary: "var(--sf-soft)",
  textTertiary: "rgba(91,88,80,0.72)",
  textQuaternary: "rgba(91,88,80,0.5)",
  textInverse: "#ffffff",
  success: "var(--sf-sage-deep)",
  successText: "var(--sf-sage-deep)",
  successBg: "var(--sf-mint)",
  successBorder: "rgba(107,148,116,0.35)",
  warning: "#9a7400",
  warningText: "#7a5b00",
  warningBg: "var(--sf-butter)",
  warningBorder: "rgba(224,180,0,0.4)",
  error: "var(--sf-coral-deep)",
  errorText: "#b4493e",
  errorBg: "rgba(224,122,110,0.18)",
  errorBorder: "rgba(224,122,110,0.4)",
  danger: "var(--sf-coral-deep)",
  dangerBg: "rgba(224,122,110,0.18)",
  info: "#2d5d86",
  infoText: "#2d5d86",
  infoBg: "var(--sf-sky)",
  infoBorder: "rgba(91,155,213,0.4)",
  purple: "#6b3f86",
  purpleBg: "var(--sf-lav)",
  purpleBorder: "rgba(167,123,196,0.4)",
  // Legacy aliases
  pastelSage: "var(--sf-mint)",
  mistyForest: "var(--sf-sage-deep)",
  warmLinen: "var(--sf-cream)",
  softCloud: "var(--sf-cream)",
  dustyRose: "rgba(224,122,110,0.18)",
  powderBlue: "var(--sf-sky)",
  paleMarigold: "var(--sf-butter)",
  lightClay: "var(--sf-lav)",
  divider: line,
  chart: ["#6b9474", "#5b9bd5", "#e0b400", "#e07a6e", "#a77bc4", "#e08a5a"],
} as const;

export const gardenRadius = {
  sm: "12px",
  md: "14px",
  lg: "20px",
  xl: "24px",
  full: "9999px",
} as const;

const lift = "0 3px 0 0 rgba(43,42,38,0.06)";

export const gardenShadows = {
  soft: `${lift}, 0 0 0 1px rgba(43,42,38,0.06)`,
  card: `${lift}, 0 0 0 1px rgba(43,42,38,0.06)`,
  medium: "0 10px 30px -12px rgba(43,42,38,0.25)",
  large: "0 24px 60px -20px rgba(43,42,38,0.35)",
  elevated: "0 10px 30px -12px rgba(43,42,38,0.25)",
  glow: "0 0 0 4px var(--sf-mint)",
  focus: "0 0 0 4px var(--sf-sky)",
  inner: "inset 0 1px 2px rgba(43,42,38,0.08)",
} as const;
