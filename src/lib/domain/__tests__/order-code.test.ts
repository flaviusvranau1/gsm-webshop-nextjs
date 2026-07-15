import { describe, expect, it } from "vitest";
import { generateOrderCode, isValidOrderCode } from "../order-code";

describe("generateOrderCode", () => {
  it("produces GSM-XXXXXX codes from the unambiguous alphabet", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateOrderCode();
      expect(code).toMatch(/^GSM-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    }
  });
  it("never emits ambiguous characters 0/O/1/I", () => {
    for (let i = 0; i < 500; i++) {
      expect(generateOrderCode()).not.toMatch(/[01OI]/);
    }
  });
});

describe("isValidOrderCode", () => {
  it("accepts generated codes (case-insensitive, trimmed)", () => {
    const code = generateOrderCode();
    expect(isValidOrderCode(code)).toBe(true);
    expect(isValidOrderCode(` ${code.toLowerCase()} `)).toBe(true);
  });
  it("rejects wrong prefix, length or alphabet", () => {
    expect(isValidOrderCode("ORD-ABC234")).toBe(false);
    expect(isValidOrderCode("GSM-ABC23")).toBe(false);
    expect(isValidOrderCode("GSM-ABC10O")).toBe(false);
  });
});
