"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import GardenRoot from "@/app/_garden/GardenRoot";
import { btnOutline, btnPop } from "@/app/_garden/ui";
import { APPLY_HELP_EMAIL, reportSaveError } from "./reportSaveError";

/** Shown instead of a blank "Application error" screen if an apply page breaks. */
export default function ApplyCrash({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportSaveError("Page crash", error);
  }, [error]);

  return (
    <GardenRoot>
      <main className="flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
        <Image src="/assets/Logo.png" alt="Sage Field" width={80} height={32} className="object-contain" />
        <h1 className="sf-display mt-8 text-4xl md:text-5xl">This page hit a snag.</h1>
        <p className="mt-5 max-w-md text-lg leading-relaxed text-[var(--sf-soft)]">
          Any steps you finished are saved, but you may need to fill in this page again. If it keeps happening, email{" "}
          <a
            href={`mailto:${APPLY_HELP_EMAIL}`}
            className="font-extrabold text-[var(--sf-sage-deep)] underline underline-offset-2"
          >
            {APPLY_HELP_EMAIL}
          </a>{" "}
          and we&apos;ll help you finish.
        </p>
        <div className="mt-9 flex flex-col gap-4 sm:flex-row">
          <button type="button" onClick={reset} className={btnPop}>
            Try again
          </button>
          <Link href="/apply/dashboard" className={btnOutline}>
            My applications
          </Link>
        </div>
      </main>
    </GardenRoot>
  );
}
