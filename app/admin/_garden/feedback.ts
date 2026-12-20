"use client";

import { useCallback } from "react";
import { useToast } from "@/app/_garden/toast";

/**
 * The shapes admin server actions return: `{ success, error? }`, `{ error }` or `{ url }`.
 * A result counts as OK unless `success === false` or it carries an `error`.
 */
export type ActionResult = { success?: boolean; error?: string | null } | null | undefined;

export const resultOk = (r: ActionResult) => !!r && r.success !== false && !r.error;

type NotifyOptions = {
  /** Success toast title, naming the record: "Approved · Ava R.". */
  success: string;
  successMessage?: string;
  /** Error toast title: "Couldn't approve · Ava R.". */
  error: string;
  /** Adds a **Try again** button to the error toast. */
  retry?: () => void;
};

/**
 * Toasts for admin writes that keep their own state: call `notify(result, …)` right after the action.
 * It reads `{ success, error }` (never ignore it) and returns whether the write worked.
 * Pass `null` as the result for a thrown request (shows the error toast).
 */
export function useNotify() {
  const toast = useToast();
  return useCallback(
    (result: ActionResult, { success, successMessage, error, retry }: NotifyOptions) => {
      const ok = resultOk(result);
      if (ok) {
        toast.show({ tone: "success", title: success, message: successMessage });
      } else {
        toast.show({
          tone: "error",
          title: error,
          message: result?.error || "Please check your connection and try again.",
          action: retry ? { label: "Try again", onClick: retry } : undefined,
        });
      }
      return ok;
    },
    [toast],
  );
}
