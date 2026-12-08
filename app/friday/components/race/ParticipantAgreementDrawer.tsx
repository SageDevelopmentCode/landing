"use client";

import { useEffect, type Dispatch, type SetStateAction } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle, PenLine, X } from "lucide-react";
import { Dancing_Script } from "next/font/google";
import type { ChildEntry, FridayFormData } from "./PitStopForm";
import { FRIDAY_PAGE_EVENT } from "@/shared/marketing/friday-page-event";
import { ParticipantAgreementBody } from "@/app/lib/participant-agreements/participant-agreement-body";

const dancingScript = Dancing_Script({
  subsets: ["latin"],
  variable: "--font-dancing-script",
});

function AgreementSectionHeader({ title }: { title: string }) {
  return (
    <h3 className="sf-display text-lg text-[var(--sf-ink)] pb-2 border-b-2 border-dashed border-[var(--sf-ink)]/10">
      {title}
    </h3>
  );
}

type Props = {
  agreementOpen: boolean;
  setAgreementOpen: Dispatch<SetStateAction<boolean>>;
  formData: FridayFormData;
  entries: ChildEntry[];
  agreementSigned: boolean;
  setAgreementSigned: Dispatch<SetStateAction<boolean>>;
  sigPrintedName: string;
  setSigPrintedName: Dispatch<SetStateAction<string>>;
  sigValue: string;
  setSigValue: Dispatch<SetStateAction<string>>;
  handleSaveSignature: () => void;
};

export default function ParticipantAgreementDrawer({
  agreementOpen,
  setAgreementOpen,
  formData,
  entries: children,
  agreementSigned,
  setAgreementSigned,
  sigPrintedName,
  setSigPrintedName,
  sigValue,
  setSigValue,
  handleSaveSignature,
}: Props) {
  useEffect(() => {
    if (!agreementOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAgreementOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [agreementOpen, setAgreementOpen]);

  return (
    <AnimatePresence>
      {agreementOpen && (
        <div className={dancingScript.variable}>
          <motion.div
            className="fixed inset-0 bg-black/60 z-[60]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAgreementOpen(false)}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Participant Agreement"
            className="fixed inset-y-0 right-0 w-full max-w-3xl z-[70] bg-white flex flex-col shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="flex-shrink-0 bg-[#123C31] px-5 py-4 flex gap-3 items-center justify-between z-10">
              <div>
                <h2 className="sf-display text-xl leading-tight text-white">
                  {FRIDAY_PAGE_EVENT.title} Participant Agreement
                </h2>
                <p className="mt-1 text-sm font-bold text-[#FFD98A]">
                  {agreementSigned ? "1" : "0"} of 1 sections signed
                </p>
              </div>
              <button
                onClick={() => setAgreementOpen(false)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50 flex-shrink-0 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="sw-candy h-3 flex-shrink-0" aria-hidden />

            {/* Scrollable Body */}
            <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8">
              <div className="flex flex-col gap-8">
                <ParticipantAgreementBody
                  variant="friday"
                  mode="garden"
                  sectionsThrough={6}
                  info={{
                    studentLabel:
                      children.length > 1 ? "Children" : "Student Name",
                    studentNames:
                      children.map((c) => c.name).filter(Boolean).join(", ") ||
                      "—",
                    parentName: formData.parentName || "—",
                    emergencyName: formData.emergencyName || "—",
                    emergencyPhone: formData.emergencyPhone || undefined,
                    photoConsent: formData.consentPhoto,
                    notes: formData.notes,
                  }}
                />

                <div className="flex flex-col gap-4">
                  <AgreementSectionHeader title="7. Parent Acknowledgment & Signature" />
                  <p className="text-sm text-[var(--sf-soft)] leading-relaxed">
                    By signing below, I confirm that I have read this
                    Agreement in its entirety and understand its contents. I
                    certify that I am the parent or legal guardian of the
                    child named above and have authority to execute this
                    Agreement.
                  </p>

                  {agreementSigned ? (
                    <div className="mt-2 border-2 border-[#1F6B4F] bg-[#D6EEDF] rounded-2xl px-4 py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <CheckCircle className="w-4 h-4 text-[#1F6B4F] flex-shrink-0" />
                        <p
                          className="text-2xl text-[var(--sf-ink)] truncate"
                          style={{
                            fontFamily: "var(--font-dancing-script)",
                          }}
                        >
                          {sigValue}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAgreementSigned(false);
                          setSigValue("");
                        }}
                        className="min-h-11 px-1 text-sm font-bold text-[var(--sf-soft)] hover:text-[var(--sf-ink)] underline shrink-0 cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2 border-2 border-dashed border-[#C8283C]/40 rounded-[24px] px-4 py-5 flex flex-col gap-3 bg-[#FFF1F2]">
                      <p className="sf-display text-lg text-[var(--sf-ink)]">
                        Sign this section
                      </p>
                      <div>
                        <label className="block text-sm font-extrabold text-[var(--sf-ink)] mb-1">
                          Full name{" "}
                          <span className="font-normal text-[var(--sf-soft)]">
                            (print)
                          </span>
                        </label>
                        <input
                          type="text"
                          value={sigPrintedName}
                          onChange={(e) =>
                            setSigPrintedName(e.target.value)
                          }
                          placeholder="Your full legal name"
                          className="w-full px-4 py-2.5 rounded-2xl border-2 border-[var(--sf-ink)]/15 text-base text-[var(--sf-ink)] placeholder:text-[var(--sf-ink)]/50 outline-none focus:border-[#C8283C] focus:ring-4 focus:ring-[#FFDDE1] transition bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-extrabold text-[var(--sf-ink)] mb-1">
                          Signature
                        </label>
                        {sigValue ? (
                          <div className="flex items-center gap-3 px-4 py-2 rounded-2xl border-2 border-dashed border-[var(--sf-ink)]/15 bg-white">
                            <p
                              className="text-2xl text-[var(--sf-ink)] flex-1"
                              style={{
                                fontFamily: "var(--font-dancing-script)",
                              }}
                            >
                              {sigValue}
                            </p>
                            <button
                              type="button"
                              onClick={() => setSigValue("")}
                              className="min-h-11 px-1 text-sm font-bold text-[var(--sf-soft)] hover:text-[var(--sf-ink)] underline shrink-0 cursor-pointer"
                            >
                              Clear
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSigValue(sigPrintedName)}
                            disabled={!sigPrintedName.trim()}
                            className="cursor-pointer w-full min-h-11 px-4 rounded-2xl border-2 border-[var(--sf-ink)]/15 bg-white text-base font-extrabold text-[#A81D31] hover:bg-[#FFF1F2] transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-left"
                          >
                            Click to sign
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSaveSignature}
                          disabled={!sigValue.trim()}
                          className="min-h-11 px-6 bg-[#C8283C] text-white text-base font-extrabold rounded-full shadow-[0_4px_0_0_#8E1628] hover:-translate-y-0.5 active:translate-y-0.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Save signature
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div
              className={`flex-shrink-0 border-t px-6 py-4 flex items-center justify-between ${
                agreementSigned
                  ? "bg-[#D6EEDF] border-[#1F6B4F]/30"
                  : "bg-white border-[var(--sf-ink)]/10"
              }`}
            >
              {agreementSigned ? (
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-[#1F6B4F]" />
                  <span className="text-sm font-extrabold text-[#17513C]">
                    Agreement signed — you&apos;re all set
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-[#A81D31]" />
                  <span className="text-sm font-bold text-[var(--sf-soft)]">
                    Signature required to continue
                  </span>
                </div>
              )}
              <button
                onClick={() => setAgreementOpen(false)}
                className="min-h-11 rounded-full border-2 border-[var(--sf-ink)]/15 bg-white px-5 text-sm font-extrabold text-[var(--sf-ink)] transition-colors hover:border-[var(--sf-ink)]/40 cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
