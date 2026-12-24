"use client";

import { useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { APPLICATION_LOCKED_ERROR } from "@/app/lib/application-edits";
import { APPLY_HELP_EMAIL, reportSaveError, type ApplyStep } from "./reportSaveError";

const SAVE_FAILED = `We couldn't save this. Your answers are still here, so please try again. If it keeps happening, email ${APPLY_HELP_EMAIL} and we'll help you finish.`;
const SIGNED_OUT =
  "Your sign-in timed out. Your answers are still here: sign in again in a new tab at sagefield.co/apply/start, then come back and save.";
const NO_APPLICATION = `We couldn't find this application. Please open it again from sagefield.co/apply/dashboard, or email ${APPLY_HELP_EMAIL} and we'll help.`;
const SITE_UPDATED = `Our site was updated while you were filling this in. Please copy any long answers, refresh the page and try again, or email ${APPLY_HELP_EMAIL} and we'll help.`;

/** Plain words for the short error codes the save actions return. */
function messageFor(error: string) {
  if (error === "Not authenticated") return SIGNED_OUT;
  if (error === "Missing application ID") return NO_APPLICATION;
  if (error === APPLICATION_LOCKED_ERROR) return error;
  return SAVE_FAILED;
}

/**
 * Saves one step of the application. A save that never reaches us (dropped or
 * blocked connection, server crash) would otherwise take down the whole page
 * and lose everything typed, so it's caught and shown on the form instead.
 */
export function useSaveStep(step: ApplyStep) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const save = (action: () => Promise<{ error: string } | undefined>) => {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result?.error) setError(messageFor(result.error));
      } catch (err) {
        // A successful save redirects to the next step by throwing; let it through.
        unstable_rethrow(err);
        reportSaveError(step, err);
        setError(unstable_isUnrecognizedActionError(err) ? SITE_UPDATED : SAVE_FAILED);
      }
    });
  };

  return { error, setError, isPending, save };
}
