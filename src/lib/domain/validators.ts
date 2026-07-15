/**
 * Romanian-specific validators, pure and dependency-free.
 */

/**
 * Validate a Romanian CUI (fiscal code) using the official checksum.
 * Accepts optional "RO" prefix and surrounding whitespace.
 * Algorithm: left-pad to 10 digits, multiply the first 9 by the key
 * 753217532, sum * 10 % 11 (11 -> 0), must equal the 10th (control) digit.
 */
export function isValidCui(input: string): boolean {
  const cleaned = input.trim().toUpperCase().replace(/^RO/, "").replace(/\s/g, "");
  if (!/^\d{2,10}$/.test(cleaned)) return false;
  const padded = cleaned.padStart(10, "0");
  const key = [7, 5, 3, 2, 1, 7, 5, 3, 2];
  const control = Number(padded[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(padded[i]) * key[i];
  }
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return check === control;
}

/** Normalize a CUI to its bare numeric form ("RO 146 39030" -> "14639030"). */
export function normalizeCui(input: string): string {
  return input.trim().toUpperCase().replace(/^RO/, "").replace(/\s/g, "");
}

/**
 * Romanian phone numbers: mobile 07xx and landline 02xx/03xx, with optional
 * +40 / 0040 / 40 international prefixes. Ignores spaces, dots, dashes.
 */
export function isValidRoPhone(input: string): boolean {
  const cleaned = input.replace(/[\s.\-()]/g, "");
  return /^(?:\+40|0040|40|0)(7\d{8}|[23]\d{8})$/.test(cleaned);
}

/** Normalize any accepted RO phone format to E.164 (+40XXXXXXXXX). */
export function normalizeRoPhone(input: string): string {
  const cleaned = input.replace(/[\s.\-()]/g, "");
  const m = cleaned.match(/^(?:\+40|0040|40|0)((?:7|2|3)\d{8})$/);
  if (!m) throw new Error(`Invalid Romanian phone number: ${input}`);
  return `+40${m[1]}`;
}
