import { describe, expect, it } from "vitest";
import {
  estimateDeliveryDate,
  formatDeliveryDate,
  isRomanianLegalHoliday,
  orthodoxEasterSunday,
} from "../delivery";

// 2026-07-13 = Monday, 2026-07-17 = Friday, 2026-07-18/19 = weekend
const at = (iso: string, hour: number) => {
  const d = new Date(iso);
  d.setHours(hour, 0, 0, 0);
  return d;
};

describe("estimateDeliveryDate", () => {
  it("before the 15:00 cutoff on a business day → next business day", () => {
    expect(estimateDeliveryDate(at("2026-07-13", 10)).getDate()).toBe(14); // Mon → Tue
  });

  it("after the cutoff → ships next day, arrives the day after", () => {
    expect(estimateDeliveryDate(at("2026-07-13", 17)).getDate()).toBe(15); // Mon 17:00 → Wed
  });

  it("Friday before cutoff → Monday (weekend skipped)", () => {
    expect(estimateDeliveryDate(at("2026-07-17", 10)).getDate()).toBe(20);
  });

  it("Friday after cutoff → Tuesday (ships Monday)", () => {
    expect(estimateDeliveryDate(at("2026-07-17", 16)).getDate()).toBe(21);
  });

  it("weekend orders ship Monday, arrive Tuesday", () => {
    expect(estimateDeliveryDate(at("2026-07-18", 11)).getDate()).toBe(21); // Sat
    expect(estimateDeliveryDate(at("2026-07-19", 11)).getDate()).toBe(21); // Sun
  });

  it("the estimate itself always lands on a business day", () => {
    for (let day = 13; day <= 19; day++) {
      for (const hour of [9, 16]) {
        const est = estimateDeliveryDate(at(`2026-07-${day}`, hour));
        expect([0, 6]).not.toContain(est.getDay());
      }
    }
  });
});

describe("orthodoxEasterSunday", () => {
  it("matches the known calendar dates", () => {
    expect(orthodoxEasterSunday(2025).toDateString()).toBe(new Date(2025, 3, 20).toDateString());
    expect(orthodoxEasterSunday(2026).toDateString()).toBe(new Date(2026, 3, 12).toDateString());
    expect(orthodoxEasterSunday(2027).toDateString()).toBe(new Date(2027, 4, 2).toDateString());
  });
});

describe("isRomanianLegalHoliday", () => {
  it("fixed holidays", () => {
    expect(isRomanianLegalHoliday(new Date(2026, 0, 1))).toBe(true); // Anul Nou
    expect(isRomanianLegalHoliday(new Date(2026, 11, 25))).toBe(true); // Crăciun
    expect(isRomanianLegalHoliday(new Date(2026, 11, 24))).toBe(false); // Ajunul NU e liber legal
    expect(isRomanianLegalHoliday(new Date(2026, 6, 13))).toBe(false); // random Monday
  });

  it("movable feasts derived from Orthodox Easter", () => {
    expect(isRomanianLegalHoliday(new Date(2026, 3, 10))).toBe(true); // Vinerea Mare 2026
    expect(isRomanianLegalHoliday(new Date(2026, 3, 13))).toBe(true); // A doua zi de Paște 2026
    expect(isRomanianLegalHoliday(new Date(2025, 5, 9))).toBe(true); // Luni de Rusalii 2025
    expect(isRomanianLegalHoliday(new Date(2026, 3, 14))).toBe(false); // Easter Tuesday is normal
  });
});

describe("estimateDeliveryDate around holidays", () => {
  it("Easter 2026 bridge: Thu Apr 9 before cutoff → Tue Apr 14", () => {
    // Fri=Vinerea Mare, Sat/Sun=weekend+Paște, Mon=a doua zi de Paște
    const est = estimateDeliveryDate(at("2026-04-09", 10));
    expect(est.toDateString()).toBe(new Date(2026, 3, 14).toDateString());
  });

  it("national-day bridge: Fri Nov 27 2026 → Wed Dec 2 (Sf. Andrei Mon + 1 Dec Tue)", () => {
    const est = estimateDeliveryDate(at("2026-11-27", 10));
    expect(est.toDateString()).toBe(new Date(2026, 11, 2).toDateString());
  });

  it("Christmas 2026: Thu Dec 24 before cutoff → Mon Dec 28", () => {
    const est = estimateDeliveryDate(at("2026-12-24", 10));
    expect(est.toDateString()).toBe(new Date(2026, 11, 28).toDateString());
  });

  it("ordering ON a holiday ships the next business day", () => {
    // Tue Dec 1 2026 (holiday) → ships Wed Dec 2 → arrives Thu Dec 3
    const est = estimateDeliveryDate(at("2026-12-01", 10));
    expect(est.toDateString()).toBe(new Date(2026, 11, 3).toDateString());
  });
});

describe("estimateDeliveryDate is Bucharest-anchored (tz-independent)", () => {
  // These use explicit UTC instants, so they assert the SAME result no
  // matter what timezone the test/CI/Vercel host runs in.
  it("13:30 UTC on Mon 13 Jul = 16:30 RO → after cutoff → Wed 15", () => {
    const est = estimateDeliveryDate(new Date("2026-07-13T13:30:00Z"));
    expect(est.toDateString()).toBe(new Date(2026, 6, 15).toDateString());
  });

  it("07:00 UTC on Mon 13 Jul = 10:00 RO → before cutoff → Tue 14", () => {
    const est = estimateDeliveryDate(new Date("2026-07-13T07:00:00Z"));
    expect(est.toDateString()).toBe(new Date(2026, 6, 14).toDateString());
  });

  it("23:00 UTC on Fri 17 Jul = 02:00 RO Sat → weekend → Tue 21", () => {
    const est = estimateDeliveryDate(new Date("2026-07-17T23:00:00Z"));
    expect(est.toDateString()).toBe(new Date(2026, 6, 21).toDateString());
  });
});

describe("formatDeliveryDate", () => {
  it("renders Romanian weekday + day + month", () => {
    const s = formatDeliveryDate(new Date("2026-07-14T12:00:00"));
    expect(s).toContain("14");
    expect(s.toLowerCase()).toContain("iulie");
    expect(s.toLowerCase()).toContain("marți");
  });
});
