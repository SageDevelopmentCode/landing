import { getBillingProgram } from "@/app/lib/application-programs";

/**
 * First day of each program, used for "age as of start date". A program with
 * no date here (not set yet), or one that has already started, counts the age
 * from the day the family applies. Add real dates here once they're set.
 */
const PROGRAM_START_DATES: Record<string, string> = {
  school_year_26_27: "2026-08-17",
};

/** Combined programs count from the earlier one (summer comes first). */
const FIRST_COMPONENT: Record<string, string> = {
  both: "summer_26",
  summer_27_school_year_27_28: "summer_27",
};

export function programStartDate(program: string, dropInProgram: string, today = new Date()) {
  const billing = getBillingProgram(program || null, dropInProgram || null);
  const iso = PROGRAM_START_DATES[FIRST_COMPONENT[billing] ?? billing];
  const start = iso ? new Date(`${iso}T00:00:00`) : null;
  return start && start > today ? start : today;
}

/** The birthday as a date, or null while it's incomplete or impossible (e.g. 02/30). */
export function birthDate(month: string, day: string, year: string) {
  if (!month || !day || year.length !== 4) return null;
  const m = Number(month), d = Number(day), y = Number(year);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

function yearsBetween(birth: Date, on: Date) {
  const hadBirthday =
    on.getMonth() > birth.getMonth() ||
    (on.getMonth() === birth.getMonth() && on.getDate() >= birth.getDate());
  return on.getFullYear() - birth.getFullYear() - (hadBirthday ? 0 : 1);
}

export type ChildAge =
  | { state: "waiting" }
  | { state: "ok"; age: number }
  | { state: "invalid"; message: string };

/** The child's age on the program's first day, worked out from the date of birth. */
export function childAgeFor(
  dob: { month: string; day: string; year: string },
  program: string,
  dropInProgram: string,
  today = new Date(),
): ChildAge {
  if (!dob.month || !dob.day || dob.year.length < 4) return { state: "waiting" };
  const birth = birthDate(dob.month, dob.day, dob.year);
  if (!birth) return { state: "invalid", message: "Please check the date of birth: that date doesn't exist." };
  if (birth > today) return { state: "invalid", message: "Please check the date of birth: it's in the future." };
  const age = yearsBetween(birth, programStartDate(program, dropInProgram, today));
  if (age < 1 || age > 18) {
    return { state: "invalid", message: `Please check the date of birth: it makes your child ${age} at the start date.` };
  }
  return { state: "ok", age };
}
