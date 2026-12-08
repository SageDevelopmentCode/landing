// Keep in sync with shared/parent/calendar.ts (web uses repo-root shared/).
import { SCHOOL_YEAR_FUN_FRIDAY_MONTHS } from "./school-year";

export function isFieldFridayCalendarEvent(event: { title: string }): boolean {
  return event.title.startsWith("Field Friday:");
}

/**
 * The Friday a "Register now!" link points at, or null when it isn't a school-year
 * Friday or has already passed (the link then just opens Tuition).
 */
export function findFridayToRegister(date: string | null | undefined): { label: string; date: string } | null {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (!date || date < today) return null;
  return SCHOOL_YEAR_FUN_FRIDAY_MONTHS.flatMap((m) => m.fridays).find((f) => f.date === date) ?? null;
}
