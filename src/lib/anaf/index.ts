import type { AnafCompany, AnafProvider } from "./types";
import { mockAnafProvider } from "./mock";
import { realAnafProvider } from "./real";

/**
 * ANAF lookup with graceful degrade: live service when reachable (public,
 * keyless), mock when disabled via env or the call fails — the demo must
 * never depend on ANAF uptime or internet access.
 */
export function getAnafProvider(): AnafProvider {
  if (process.env.ANAF_LOOKUP === "off") return mockAnafProvider;
  return {
    isDemo: false,
    async lookupCui(cui): Promise<AnafCompany> {
      try {
        return await realAnafProvider.lookupCui(cui);
      } catch {
        return mockAnafProvider.lookupCui(cui);
      }
    },
  };
}
