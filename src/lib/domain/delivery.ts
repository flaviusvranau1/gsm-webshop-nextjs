/**
 * Estimated delivery date shown on product pages (the flax.ro lesson:
 * a CONCRETE date — "marți, 14 iulie" — converts better than "1-2 zile").
 * Rules: orders before the 15:00 cutoff on a business day ship the same
 * day and arrive the NEXT business day; later orders ship the next
 * business day and arrive the one after. Weekends and Romanian legal
 * holidays (Codul muncii art. 139, incl. the Orthodox-Easter movable
 * feasts) are skipped.
 */

const CUTOFF_HOUR = 15;

/**
 * Orthodox Easter Sunday (Gregorian calendar) via the Meeus Julian
 * algorithm + the 13-day Julian→Gregorian offset. The offset is exact for
 * 1900–2099, far beyond this shop's horizon.
 */
export function orthodoxEasterSunday(year: number): Date {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31); // 3=March, 4=April (Julian)
  const day = ((d + e + 114) % 31) + 1;
  return new Date(year, month - 1, day + 13);
}

const holidayCache = new Map<number, Set<string>>();

const key = (d: Date) => `${d.getMonth() + 1}-${d.getDate()}`;

/** All Romanian legal public holidays of a year, as "month-day" keys. */
function legalHolidays(year: number): Set<string> {
  const cached = holidayCache.get(year);
  if (cached) return cached;

  const fixed = [
    [1, 1], [1, 2],   // Anul Nou
    [1, 6], [1, 7],   // Boboteaza, Sf. Ioan
    [1, 24],          // Unirea Principatelor
    [5, 1],           // Ziua Muncii
    [6, 1],           // Ziua Copilului
    [8, 15],          // Adormirea Maicii Domnului
    [11, 30],         // Sf. Andrei
    [12, 1],          // Ziua Națională
    [12, 25], [12, 26], // Crăciunul
  ];
  const set = new Set(fixed.map(([m, d]) => `${m}-${d}`));

  const easter = orthodoxEasterSunday(year);
  for (const offset of [-2, 0, 1, 49, 50]) {
    // Vinerea Mare, Paște (duminică+luni), Rusalii (duminică+luni)
    const d = new Date(year, easter.getMonth(), easter.getDate() + offset);
    set.add(key(d));
  }

  holidayCache.set(year, set);
  return set;
}

export function isRomanianLegalHoliday(d: Date): boolean {
  return legalHolidays(d.getFullYear()).has(key(d));
}

function isBusinessDay(d: Date): boolean {
  const day = d.getDay();
  return day !== 0 && day !== 6 && !isRomanianLegalHoliday(d);
}

function nextBusinessDay(d: Date): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  while (!isBusinessDay(next)) next.setDate(next.getDate() + 1);
  return next;
}

/**
 * The shop's wall-clock day and hour in Bucharest, regardless of where
 * the server runs. Deployed on Vercel (UTC) a naive `now.getHours()`
 * would read the 15:00 cutoff three hours early and cross day boundaries
 * wrong — so we read the calendar via the RO timezone explicitly.
 */
function bucharestNow(now: Date): { year: number; month: number; day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get("year"), month: get("month") - 1, day: get("day"), hour: get("hour") % 24 };
}

export function estimateDeliveryDate(now: Date = new Date()): Date {
  const { year, month, day, hour } = bucharestNow(now);
  const today = new Date(year, month, day);
  const shipsToday = isBusinessDay(today) && hour < CUTOFF_HOUR;
  const shipDay = shipsToday ? today : nextBusinessDay(today);
  return nextBusinessDay(shipDay);
}

/** "marți, 14 iulie" — weekday + day + month, ro-RO. */
export function formatDeliveryDate(date: Date): string {
  return new Intl.DateTimeFormat("ro-RO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}
