import { describe, expect, it } from "vitest";
import {
  assertTransition,
  canTransition,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
} from "../order-status";

describe("order status transitions", () => {
  it("allows the happy path NOUA -> ... -> LIVRATA", () => {
    expect(canTransition("NOUA", "CONFIRMATA")).toBe(true);
    expect(canTransition("CONFIRMATA", "IN_PREGATIRE")).toBe(true);
    expect(canTransition("IN_PREGATIRE", "EXPEDIATA")).toBe(true);
    expect(canTransition("EXPEDIATA", "LIVRATA")).toBe(true);
  });

  it("forbids skipping steps and moving backwards", () => {
    expect(canTransition("NOUA", "EXPEDIATA")).toBe(false);
    expect(canTransition("NOUA", "LIVRATA")).toBe(false);
    expect(canTransition("EXPEDIATA", "NOUA")).toBe(false);
    expect(canTransition("LIVRATA", "CONFIRMATA")).toBe(false);
  });

  it("terminal states allow nothing (except LIVRATA -> RETURNATA)", () => {
    expect(ORDER_TRANSITIONS.ANULATA).toHaveLength(0);
    expect(ORDER_TRANSITIONS.RETURNATA).toHaveLength(0);
    expect(canTransition("LIVRATA", "RETURNATA")).toBe(true);
  });

  it("cancellation is possible before shipping, not after", () => {
    expect(canTransition("NOUA", "ANULATA")).toBe(true);
    expect(canTransition("CONFIRMATA", "ANULATA")).toBe(true);
    expect(canTransition("IN_PREGATIRE", "ANULATA")).toBe(true);
    expect(canTransition("EXPEDIATA", "ANULATA")).toBe(false);
    expect(canTransition("LIVRATA", "ANULATA")).toBe(false);
  });

  it("assertTransition throws with a descriptive message", () => {
    expect(() => assertTransition("NOUA", "LIVRATA")).toThrow(/NOUA -> LIVRATA/);
  });

  it("every status has an entry in the transition map", () => {
    for (const s of ORDER_STATUSES) {
      expect(ORDER_TRANSITIONS[s]).toBeDefined();
    }
  });
});
