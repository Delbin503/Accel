/* Country dialing codes for phone fields (name + code; no flag emojis per the
   design system's icon rules). Shared by every form that takes a phone number. */

/** `digits` is how many digits a number has after the dial code: [min, max]. */
export const COUNTRY_CODES: { code: string; name: string; digits: [number, number] }[] = [
  { code: "+65",  name: "Singapore",            digits: [8, 8] },
  { code: "+60",  name: "Malaysia",             digits: [9, 10] },
  { code: "+62",  name: "Indonesia",            digits: [9, 12] },
  { code: "+66",  name: "Thailand",             digits: [9, 9] },
  { code: "+63",  name: "Philippines",          digits: [10, 10] },
  { code: "+84",  name: "Vietnam",              digits: [9, 10] },
  { code: "+91",  name: "India",                digits: [10, 10] },
  { code: "+86",  name: "China",                digits: [11, 11] },
  { code: "+852", name: "Hong Kong",            digits: [8, 8] },
  { code: "+81",  name: "Japan",                digits: [10, 10] },
  { code: "+82",  name: "South Korea",          digits: [9, 10] },
  { code: "+61",  name: "Australia",            digits: [9, 9] },
  { code: "+64",  name: "New Zealand",          digits: [8, 10] },
  { code: "+44",  name: "United Kingdom",       digits: [10, 10] },
  { code: "+1",   name: "United States",        digits: [10, 10] },
  { code: "+971", name: "United Arab Emirates", digits: [9, 9] },
  { code: "+966", name: "Saudi Arabia",         digits: [9, 9] },
  { code: "+49",  name: "Germany",              digits: [10, 11] },
  { code: "+33",  name: "France",               digits: [9, 9] },
];

export const DEFAULT_DIAL_CODE = "+65";

/** Split a stored phone string ("+65 9123 4567") into dial code + national number. */
export function splitPhone(raw: string | undefined): { dialCode: string; number: string } {
  const v = (raw ?? "").trim();
  if (!v) return { dialCode: DEFAULT_DIAL_CODE, number: "" };
  // Longest code first so "+65" wins over "+6", "+1" matched last, etc.
  const match = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length).find((c) => v.startsWith(c.code));
  if (match) return { dialCode: match.code, number: v.slice(match.code.length).trim() };
  return { dialCode: DEFAULT_DIAL_CODE, number: v };
}

/* ── Digit count ─────────────────────────────────────────────────────────── */

/** How many digits a number takes after this dial code, or null for a code we don't know. */
export function phoneDigitRange(dialCode: string): { min: number; max: number; country: string } | null {
  const c = COUNTRY_CODES.find((x) => x.code === dialCode);
  return c ? { min: c.digits[0], max: c.digits[1], country: c.name } : null;
}

/** Keeps digits and spaces only, and stops at the country's maximum number of digits. */
export function sanitizePhoneNumber(dialCode: string, value: string): string {
  const max = phoneDigitRange(dialCode)?.max ?? 15;
  let digits = 0;
  let out = "";
  for (const ch of value) {
    if (/\d/.test(ch)) {
      if (digits >= max) continue;
      digits += 1;
      out += ch;
    } else if (ch === " " && out && !out.endsWith(" ")) {
      out += ch;
    }
  }
  return out;
}

/**
 * Why a phone number can't be used yet, or null when it's fine. An empty number
 * is fine (phone is optional); a number is fine once it has the country's digit count.
 * "Singapore numbers have 8 digits after +65 — 6 entered."
 */
export function phoneNumberError(dialCode: string, number: string): string | null {
  const entered = number.replace(/\D/g, "").length;
  const range = phoneDigitRange(dialCode);
  if (entered === 0 || !range) return null;
  if (entered >= range.min && entered <= range.max) return null;
  const need = range.min === range.max ? `${range.min}` : `${range.min}–${range.max}`;
  return `${range.country} numbers have ${need} digits after ${dialCode} — ${entered} entered.`;
}
