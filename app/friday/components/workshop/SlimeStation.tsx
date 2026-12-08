"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

const W = 300;
const H = 250;
const CX = W / 2;
const CY = 132;
const R = 82;
const N = 16;
const WEDGES = 6;
const SWIRL_R = 190;
/** Red share of each stripe and how far it twists, from "just poured" to "fully swirled". */
const widthAt = (mix: number) => 0.14 + mix * 0.36;
const twistAt = (mix: number) => 0.3 + mix * 2.5;

type Blob = { dx: number; dy: number; vx: number; vy: number }[];

/** Smooth closed curve through the blob's points. */
function blobPath(blob: Blob) {
  const pts = blob.map((p, i) => {
    const a = (i / N) * Math.PI * 2;
    return [CX + Math.cos(a) * R * 1.12 + p.dx, CY + Math.sin(a) * R * 0.94 + p.dy];
  });
  const at = (i: number) => pts[(i + N) % N];
  let d = `M${at(0)[0].toFixed(1)} ${at(0)[1].toFixed(1)}`;
  for (let i = 0; i < N; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c = [
      p1[0] + (p2[0] - p0[0]) / 6,
      p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6,
      p2[1] - (p3[1] - p1[1]) / 6,
      p2[0],
      p2[1],
    ];
    d += ` C${c.map((n) => n.toFixed(1)).join(" ")}`;
  }
  return `${d} Z`;
}

/** Peppermint stripes around the origin. */
function swirlPath(mix: number) {
  const edge = (a0: number, k: number) => {
    const r = (SWIRL_R * k) / 10;
    const a = a0 + twistAt(mix) * (k / 10);
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  };
  let d = "";
  for (let w = 0; w < WEDGES; w++) {
    const a0 = (w / WEDGES) * Math.PI * 2;
    const a1 = a0 + ((Math.PI * 2) / WEDGES) * widthAt(mix);
    d += "M0 0";
    for (let k = 1; k <= 10; k++) d += ` L${edge(a0, k)}`;
    for (let k = 10; k >= 1; k--) d += ` L${edge(a1, k)}`;
    d += " Z ";
  }
  return d;
}

const restBlob = (): Blob => Array.from({ length: N }, () => ({ dx: 0, dy: 0, vx: 0, vy: 0 }));
const REST_PATH = blobPath(restBlob());

/** Grab it, stretch it, and let go: every pull mixes in more peppermint. */
export default function SlimeStation({ done, onDone }: { done: boolean; onDone: () => void }) {
  const clip = `sw-slime${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const reduced = useReducedMotion();
  const [mix, setMix] = useState(0);

  const svgRef = useRef<SVGSVGElement>(null);
  const clipRef = useRef<SVGPathElement>(null);
  const skinRef = useRef<SVGPathElement>(null);
  const shineRef = useRef<SVGPathElement>(null);
  const swirlRef = useRef<SVGGElement>(null);
  const faceRef = useRef<SVGGElement>(null);

  const blob = useRef<Blob>(restBlob());
  const pull = useRef<{ angle: number; x0: number; y0: number; dx: number; dy: number } | null>(null);
  const spin = useRef({ angle: 0, speed: 0 });
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const addMix = (amount: number) => setMix((m) => Math.min(1, m + amount));
  useEffect(() => {
    if (mix >= 1 && !done) onDone();
  }, [mix, done, onDone]);

  const run = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const step = () => {
      let energy = Math.abs(spin.current.speed) * 60;
      let mx = 0;
      let my = 0;
      const grab = pull.current;
      const pts = blob.current;
      const before = pts.map((p) => [p.dx, p.dy]);
      pts.forEach((p, i) => {
        let tx = 0;
        let ty = 0;
        if (grab) {
          const a = (i / N) * Math.PI * 2;
          const gap = Math.atan2(Math.sin(a - grab.angle), Math.cos(a - grab.angle));
          const weight = Math.exp(-(gap * gap) / 0.42);
          tx = grab.dx * weight;
          ty = grab.dy * weight;
        }
        // Spring to the target, with a little drag from the neighbours so it wobbles like slime.
        const prev = before[(i + N - 1) % N];
        const next = before[(i + 1) % N];
        p.vx = (p.vx + (tx - p.dx) * 0.13 + ((prev[0] + next[0]) / 2 - p.dx) * 0.12) * 0.86;
        p.vy = (p.vy + (ty - p.dy) * 0.13 + ((prev[1] + next[1]) / 2 - p.dy) * 0.12) * 0.86;
        p.dx += p.vx;
        p.dy += p.vy;
        mx += p.dx / N;
        my += p.dy / N;
        energy += Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(tx - p.dx) + Math.abs(ty - p.dy);
      });
      spin.current.angle += spin.current.speed;
      spin.current.speed *= 0.96;

      const d = blobPath(pts);
      clipRef.current?.setAttribute("d", d);
      skinRef.current?.setAttribute("d", d);
      swirlRef.current?.setAttribute("transform", `translate(${CX + mx} ${CY + my}) rotate(${spin.current.angle})`);
      faceRef.current?.setAttribute("transform", `translate(${mx * 1.5} ${my * 1.5})`);
      shineRef.current?.setAttribute("transform", `translate(${mx} ${my})`);
      if (grab || energy > 0.6) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const toSvg = (e: React.PointerEvent) => {
    const box = svgRef.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * W, ((e.clientY - box.top) / box.height) * H];
  };

  const squish = () => {
    addMix(0.25);
    if (reduced) return;
    blob.current.forEach((p, i) => {
      const a = (i / N) * Math.PI * 2;
      p.vx += Math.cos(a) * 13;
      p.vy -= Math.sin(a) * 10;
    });
    spin.current.speed += 5;
    run();
  };

  const down = (e: React.PointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = toSvg(e);
    pull.current = { angle: Math.atan2(y - CY, x - CX), x0: x, y0: y, dx: 0, dy: 0 };
    if (!reduced) run();
  };
  const move = (e: React.PointerEvent) => {
    const grab = pull.current;
    if (!grab) return;
    const [x, y] = toSvg(e);
    const dx = x - grab.x0;
    const dy = y - grab.y0;
    const limit = Math.min(1, 105 / (Math.hypot(dx, dy) || 1));
    grab.dx = dx * limit;
    grab.dy = dy * limit;
  };
  const release = () => {
    const grab = pull.current;
    if (!grab) return;
    pull.current = null;
    const stretch = Math.hypot(grab.dx, grab.dy);
    if (stretch < 8) {
      squish();
      return;
    }
    addMix(stretch > 45 ? 0.34 : 0.2);
    spin.current.speed += 2 + stretch / 18;
    if (!reduced) run();
  };

  return (
    <div className="flex flex-1 flex-col items-center">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[320px] select-none overflow-visible" aria-hidden>
        <defs>
          <clipPath id={clip}>
            <path ref={clipRef} d={REST_PATH} />
          </clipPath>
        </defs>
        <ellipse cx={CX} cy={H - 24} rx="104" ry="13" fill="#8E1628" opacity="0.16" />
        <g
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={() => {
            pull.current = null;
          }}
          className="cursor-grab active:cursor-grabbing"
          style={{ touchAction: "pan-y" }}
        >
          <g clipPath={`url(#${clip})`}>
            <rect x="-100" y="-100" width={W + 200} height={H + 200} fill="#fff" />
            <g ref={swirlRef} transform={`translate(${CX} ${CY})`}>
              <path d={swirlPath(mix)} fill="#D93248" />
            </g>
          </g>
          <path ref={skinRef} d={REST_PATH} fill="none" stroke="#F3A3AE" strokeWidth="7" strokeLinejoin="round" />
          <path ref={shineRef} d={`M${CX - 62} ${CY - 34} Q${CX - 46} ${CY - 60} ${CX - 14} ${CY - 63}`} fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" opacity="0.85" />
          <g ref={faceRef}>
            <ellipse cx={CX} cy={CY + 10} rx="44" ry="29" fill="#fff" />
            <circle cx={CX - 18} cy={CY + 4} r="6.5" fill="#2b2a26" />
            <circle cx={CX + 18} cy={CY + 4} r="6.5" fill="#2b2a26" />
            <circle cx={CX - 16} cy={CY + 1.6} r="2.2" fill="#fff" />
            <circle cx={CX + 20} cy={CY + 1.6} r="2.2" fill="#fff" />
            <path d={done ? `M${CX - 10} ${CY + 14} Q${CX} ${CY + 33} ${CX + 10} ${CY + 14} Z` : `M${CX - 8} ${CY + 16} Q${CX} ${CY + 25} ${CX + 8} ${CY + 16}`} fill={done ? "#8E1628" : "none"} stroke="#2b2a26" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={CX - 30} cy={CY + 15} r="5" fill="#F59AA6" />
            <circle cx={CX + 30} cy={CY + 15} r="5" fill="#F59AA6" />
          </g>
        </g>
      </svg>

      <div className="mt-auto flex min-h-[104px] w-full flex-col items-center justify-end gap-3">
        <div
          className="h-3 w-full max-w-[220px] overflow-hidden rounded-full bg-white"
          role="progressbar"
          aria-label="Peppermint mixed in"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(mix * 100)}
        >
          <span className="block h-full rounded-full bg-[#C8283C] transition-[width] duration-500" style={{ width: `${mix * 100}%` }} />
        </div>
        <button
          type="button"
          onClick={squish}
          className="min-h-11 cursor-pointer rounded-full bg-[#C8283C] px-6 text-base font-extrabold text-white shadow-[0_4px_0_0_#8E1628] transition-all hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_0_#8E1628] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C8283C]/40"
        >
          Squish it!
        </button>
      </div>
    </div>
  );
}
