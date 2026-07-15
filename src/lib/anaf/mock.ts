import { isValidCui } from "@/lib/domain/validators";
import type { AnafProvider } from "./types";

/** Deterministic fake firm for any checksum-valid CUI — demo mode. */
export const mockAnafProvider: AnafProvider = {
  isDemo: true,
  async lookupCui(cui) {
    if (!isValidCui(cui)) return { found: false };
    return {
      found: true,
      name: `FIRMA DEMO ${cui.slice(-4)} SRL`,
      regCom: `J06/${cui.slice(-3)}/2020`,
      address: "Str. Demonstrației nr. 1, Bistrița, Bistrița-Năsăud",
      vatPayer: true,
    };
  },
};
