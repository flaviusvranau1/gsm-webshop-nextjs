import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  retries: 0,
  // Cold-start Turbopack compiles routes on first hit — a POST can take
  // >5s the first time, so the default expect timeout is too tight.
  expect: { timeout: 20_000 },
  use: {
    baseURL: "http://localhost:3006",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run dev -- -p 3006",
    url: "http://localhost:3006",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
