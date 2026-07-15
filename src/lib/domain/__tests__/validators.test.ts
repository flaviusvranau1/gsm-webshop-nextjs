import { describe, expect, it } from "vitest";
import { isValidCui, isValidRoPhone, normalizeCui, normalizeRoPhone } from "../validators";

describe("isValidCui", () => {
  it("accepts real CUIs (checksum-valid)", () => {
    // Flax Computers SRL — public CUI RO14639030
    expect(isValidCui("14639030")).toBe(true);
    expect(isValidCui("RO14639030")).toBe(true);
    expect(isValidCui("ro 146 390 30")).toBe(true);
  });
  it("rejects checksum-invalid CUIs", () => {
    expect(isValidCui("14639031")).toBe(false);
    expect(isValidCui("12345678")).toBe(false);
  });
  it("rejects malformed input", () => {
    expect(isValidCui("")).toBe(false);
    expect(isValidCui("1")).toBe(false); // too short
    expect(isValidCui("12345678901")).toBe(false); // too long
    expect(isValidCui("ABC123")).toBe(false);
  });
});

describe("normalizeCui", () => {
  it("strips prefix and whitespace", () => {
    expect(normalizeCui(" RO 146 39030 ")).toBe("14639030");
  });
});

describe("isValidRoPhone", () => {
  it("accepts mobile and landline in all common formats", () => {
    expect(isValidRoPhone("0712345678")).toBe(true);
    expect(isValidRoPhone("07XX XXX XXX")).toBe(true);
    expect(isValidRoPhone("+40712345678")).toBe(true);
    expect(isValidRoPhone("0040712345678")).toBe(true);
    expect(isValidRoPhone("0263-212-345")).toBe(true); // landline Bistrița
  });
  it("rejects wrong lengths and foreign prefixes", () => {
    expect(isValidRoPhone("075570959")).toBe(false);
    expect(isValidRoPhone("07123456781")).toBe(false);
    expect(isValidRoPhone("+49712345678")).toBe(false);
    expect(isValidRoPhone("0555123456")).toBe(false); // 05xx is not RO geographic/mobile
  });
});

describe("normalizeRoPhone", () => {
  it("normalizes to E.164", () => {
    expect(normalizeRoPhone("07XX XXX XXX")).toBe("+40712345678");
    expect(normalizeRoPhone("0040712345678")).toBe("+40712345678");
  });
  it("throws on invalid input", () => {
    expect(() => normalizeRoPhone("12345")).toThrow();
  });
});
