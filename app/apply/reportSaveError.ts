export const APPLY_HELP_EMAIL = "sabrina@sagefield.co";

export const APPLY_STEPS = [
  "Step 1",
  "Step 2",
  "Step 3",
  "Step 4",
  "Step 5",
  "Quick Step 1",
  "Quick Step 2",
  "Quick Step 3",
  "Quick Step 4",
  "Page crash",
] as const;

export type ApplyStep = (typeof APPLY_STEPS)[number];

/** Tells staff a save failed in the family's browser. Never includes form answers. */
export function reportSaveError(step: ApplyStep, err: unknown) {
  const message = err instanceof Error ? `${err.name}: ${err.message}` : "Unknown error";
  void fetch("/api/apply/report-save-error", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step, message }),
    keepalive: true,
  }).catch(() => {});
}
