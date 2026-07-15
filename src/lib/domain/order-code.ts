/**
 * Human-facing order codes: GSM-XXXXXX from an unambiguous alphabet
 * (no 0/O/1/I). Uniqueness is checked server-side against the DB at
 * creation time; this module only generates candidates.
 */

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 6;

export function generateOrderCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[Math.floor(random() * ALPHABET.length)];
  }
  return `GSM-${code}`;
}

export function isValidOrderCode(code: string): boolean {
  return new RegExp(`^GSM-[${ALPHABET}]{${CODE_LENGTH}}$`).test(code.trim().toUpperCase());
}
