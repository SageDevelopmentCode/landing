export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/**
 * Like `formatPhone`, but keeps numbers from outside the US whole (e.g. a
 * Korean mobile, 010-1234-5678) instead of cutting them to 10 digits.
 */
export function formatInternationalPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 15);
  if (value.trim().startsWith("+")) return `+${digits}`;
  return digits.length > 10 ? digits : formatPhone(digits);
}
