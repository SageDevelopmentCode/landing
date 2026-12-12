export const CHILD_AGE_MESSAGE = "Please enter your child's age as a whole number from 1 to 18.";

/**
 * Keeps a decimal point while typing: dropping it would turn "6.5" into "65".
 * `wholeAge` removes the fraction when the field loses focus or the form saves.
 */
export function cleanAgeInput(value: string) {
  return value.normalize("NFKC").replace(/[^\d.,]/g, "").slice(0, 5);
}

/** "6.5" → "6" */
export function wholeAge(value: string) {
  return value.match(/^\d+/)?.[0] ?? "";
}

export function isValidAge(value: string) {
  const age = Number(wholeAge(value));
  return age >= 1 && age <= 18;
}
