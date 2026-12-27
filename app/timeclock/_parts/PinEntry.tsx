"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Delete } from "lucide-react";
import { lookupEmployeeByCode } from "@/app/actions/timeclock";
import type { TimeclockTeacher } from "@/app/actions/timeclock";
import { Draw, Leaf, Star, Sun } from "@/app/_garden/ui";
import { Spinner } from "@/app/parent/_garden/ui";

const CODE_LENGTH = 5;
const LOCKOUT_DELAYS = [0, 1000, 5000, 30000, 60000]; // per fail count
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "backspace", "0", "enter"] as const;

const keyBase =
  "flex h-16 cursor-pointer select-none items-center justify-center rounded-[22px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)] active:translate-y-1 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0";
const digitKey = `${keyBase} sf-display bg-[var(--sf-cream)] text-2xl text-[var(--sf-ink)] shadow-[0_4px_0_0_rgba(43,42,38,0.14)] ring-1 ring-[var(--sf-ink)]/[0.07] hover:bg-[var(--sf-butter)]/60 active:shadow-[0_1px_0_0_rgba(43,42,38,0.14)]`;
const backKey = `${keyBase} bg-[var(--sf-sky)] text-[#2d5d86] shadow-[0_4px_0_0_#a9cbe8] hover:brightness-[0.97] active:shadow-[0_1px_0_0_#a9cbe8]`;
const enterKey = `${keyBase} bg-[var(--sf-coral-deep)] text-base font-extrabold text-white shadow-[0_4px_0_0_#b85a4f] hover:brightness-105 active:shadow-[0_1px_0_0_#b85a4f]`;

export default function PinEntry({ onSuccess }: { onSuccess: (teacher: TimeclockTeacher, code: string) => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const [lockCountdown, setLockCountdown] = useState(0);
  const submitting = useRef(false);
  const isLocked = lockCountdown > 0;
  // The first miss only pauses the keypad for a second, so it isn't "too many".
  const message = isLocked && failCount > 1 ? `Too many attempts. Try again in ${lockCountdown}s.` : error;

  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    const interval = setInterval(() => {
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      setLockCountdown(Math.max(0, remaining));
      if (remaining <= 0) setLockedUntil(0);
    }, 200);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  function appendDigit(d: string) {
    if (pin.length >= CODE_LENGTH || loading || isLocked) return;
    setError("");
    setPin((p) => (p + d).slice(0, CODE_LENGTH));
  }

  function removeDigit() {
    if (loading || isLocked) return;
    setPin((p) => p.slice(0, -1));
    setError("");
  }

  async function submit() {
    if (pin.length !== CODE_LENGTH || isLocked || submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const teacher = await lookupEmployeeByCode(pin);
      if (teacher) {
        onSuccess(teacher, pin);
        return;
      }
      const nextFail = failCount + 1;
      const delayMs = LOCKOUT_DELAYS[Math.min(nextFail, LOCKOUT_DELAYS.length - 1)];
      setFailCount(nextFail);
      setLockedUntil(Date.now() + delayMs);
      setLockCountdown(Math.ceil(delayMs / 1000));
      setPin("");
      setError("Invalid code. Please try again.");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } catch {
      // Not a wrong code: keep the digits so Enter tries again.
      setError("Couldn't connect. Please try again.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  // Keyboard input support
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= "0" && e.key <= "9") appendDigit(e.key);
      else if (e.key === "Backspace") removeDigit();
      // Enter on a focused key already presses that key.
      else if (e.key === "Enter" && !(e.target as Element | null)?.closest?.("button")) void submit();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <Draw className="absolute left-[8%] top-[10%] hidden md:block">
        <Sun className="h-28 w-28" />
      </Draw>
      <Draw className="absolute bottom-[10%] right-[9%] hidden md:block" delay={0.2}>
        <Leaf className="h-32 w-32" />
      </Draw>
      <Draw className="absolute right-[14%] top-[16%] hidden lg:block" delay={0.35}>
        <Star className="h-14 w-14" />
      </Draw>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className="sf-tape relative flex w-full max-w-sm flex-col items-center gap-6 rounded-[36px] bg-white px-6 pb-8 pt-9 shadow-[0_30px_60px_-35px_rgba(43,42,38,0.55)] ring-1 ring-[var(--sf-ink)]/[0.06] sm:px-9"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <Image src="/assets/Logo.png" alt="" width={64} height={64} className="object-contain" />
          <p className="sf-hand text-xl leading-none text-[var(--sf-sage-deep)]">Sage Field</p>
          <h1 className="sf-display text-[1.9rem] leading-none">Employee Time Clock</h1>
        </div>

        <div className="flex w-full flex-col items-center gap-3">
          <p className="text-[15px] font-bold text-[var(--sf-soft)]">Enter your employee code</p>
          <motion.div animate={shake ? { x: [-8, 8, -6, 6, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.4 }} className="flex gap-3">
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <span
                key={i}
                aria-hidden="true"
                className={`h-5 w-5 rounded-full border-2 transition-all duration-150 ${
                  i < pin.length ? "scale-110 border-[var(--sf-sage)] bg-[var(--sf-sage)]" : "border-[var(--sf-ink)]/20 bg-white"
                }`}
              />
            ))}
          </motion.div>
          <span className="sr-only" role="status">
            {pin.length > 0 ? `${pin.length} of ${CODE_LENGTH} digits entered` : ""}
          </span>
          <p role="alert" className="min-h-5 text-center text-sm font-bold text-[#b0483c]">
            {message}
          </p>
        </div>

        <div className="grid w-full grid-cols-3 gap-3">
          {KEYS.map((key) => {
            if (key === "backspace") {
              return (
                <button key={key} type="button" aria-label="Delete last digit" onClick={removeDigit} disabled={isLocked || loading} className={backKey}>
                  <Delete className="h-6 w-6" aria-hidden="true" />
                </button>
              );
            }
            if (key === "enter") {
              return (
                <button
                  key={key}
                  type="button"
                  aria-label="Enter"
                  aria-busy={loading || undefined}
                  onClick={() => void submit()}
                  disabled={pin.length !== CODE_LENGTH || isLocked || loading}
                  className={enterKey}
                >
                  {loading ? <Spinner className="h-5 w-5" /> : "Enter"}
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                // Keep focus off a clicked digit, so the Enter key still submits.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => appendDigit(key)}
                disabled={isLocked || loading || pin.length >= CODE_LENGTH}
                className={digitKey}
              >
                {key}
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
