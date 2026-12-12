"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { GardenDialog } from "@/app/parent/_garden/sheet";
import { inputCls } from "@/app/parent/_garden/fields";
import { Spinner, btnSageSm, linkSoft } from "@/app/parent/_garden/ui";

interface Props {
  autoOpen?: boolean;
  applicationId?: string;
  onSuccess?: () => void;
}

export default function EnrollmentCodeEntry({
  autoOpen = false,
  applicationId,
  onSuccess,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!autoOpen) return;
    const t = setTimeout(() => setOpen(true), 1000);
    return () => clearTimeout(t);
  }, [autoOpen]);

  function close() {
    setOpen(false);
    setCode("");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/apply/redeem-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, applicationId }),
    });

    if (res.ok) {
      if (onSuccess) {
        onSuccess();
      } else {
        router.push("/parent/dashboard");
      }
    } else {
      setError("Invalid code. Please try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 cursor-pointer items-center rounded-full text-sm font-extrabold text-[#5c4500] underline underline-offset-2 transition hover:text-[var(--sf-ink)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--sf-sky)]"
      >
        Have an enrollment code?
      </button>

      <GardenDialog open={open} onClose={close} title="Have an enrollment code?">
        <p className="mt-2 text-[15px] font-semibold leading-relaxed text-[var(--sf-soft)]">
          Enter the code you received to access your parent dashboard.
        </p>
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="enrollment-code" className="sr-only">
            Enrollment code
          </label>
          <input
            id="enrollment-code"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter code…"
            disabled={loading}
            data-autofocus
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "enrollment-code-error" : undefined}
            className={`${inputCls} sm:flex-1`}
          />
          <button type="submit" disabled={loading || !code.trim()} className={btnSageSm}>
            {loading ? (
              <>
                <Spinner /> Checking…
              </>
            ) : (
              "Submit"
            )}
          </button>
        </form>
        {error && (
          <p id="enrollment-code-error" role="alert" className="mt-2 text-[13px] font-bold text-[var(--sf-coral-deep)]">
            ⚠ {error}
          </p>
        )}
        <button type="button" onClick={close} className={`${linkSoft} mt-3 -ml-2 text-[var(--sf-soft)]`}>
          I don&apos;t have a code
        </button>
      </GardenDialog>
    </>
  );
}
