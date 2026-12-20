"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";

/**
 * Admin Garden kit. In the admin portal the page scrolls inside `<main>` (the layout is h-screen),
 * not the window, so the GSAP `Reveal` / `CountUp` from app/_garden/motion (ScrollTrigger on the
 * window) never fire for content below the fold. Use these IntersectionObserver-based versions instead.
 */

/** Gentle fade-up when the block scrolls into view (once). Static under reduced motion. */
export function Rise({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** A number that counts up from 0 the first time it is seen. Shows the final value under reduced motion. */
export function Count({ value, prefix = "", className = "" }: { value: number; prefix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, {
      duration: 1.2,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(v),
      onComplete: () => setShown(null),
    });
    return () => controls.stop();
  }, [inView, reduce, value]);

  const n = shown === null ? value : shown;
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {Math.round(n).toLocaleString("en-US")}
    </span>
  );
}

/**
 * The admin card: white soft card with an icon bubble, an h2 and an optional "View all →".
 * Admin pages are denser than the parent portal, so dashboard blocks use Panels instead of
 * page-level SectionHeaders.
 */
export function Panel({
  id,
  title,
  icon,
  tint = "bg-[var(--sf-mint)] text-[var(--sf-sage-deep)]",
  note,
  action,
  children,
  className = "",
}: {
  id: string;
  title: ReactNode;
  icon: ReactNode;
  /** Classes for the icon bubble, e.g. "bg-[var(--sf-sky)] text-[#2d5d86]". */
  tint?: string;
  note?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`flex flex-col rounded-[28px] bg-white p-5 shadow-[0_20px_50px_-30px_rgba(43,42,38,0.5)] ring-1 ring-[var(--sf-ink)]/[0.06] sm:p-6 ${className}`}
    >
      <div className="mb-4 flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${tint}`} aria-hidden="true">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={id} className="sf-display text-[1.45rem] leading-tight">
            {title}
          </h2>
          {note ? <p className="sf-hand text-base leading-tight text-[var(--sf-sage-deep)]">{note}</p> : null}
        </div>
        {action ? <div className="-mr-2 -mt-1 shrink-0">{action}</div> : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** Small "nothing here" line inside a Panel (real copy). */
export function PanelEmpty({ emoji = "🌿", children }: { emoji?: string; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl bg-[var(--sf-cream)] px-4 py-3 text-sm font-bold text-[var(--sf-soft)]">
      <span aria-hidden="true">{emoji}</span>
      {children}
    </p>
  );
}
