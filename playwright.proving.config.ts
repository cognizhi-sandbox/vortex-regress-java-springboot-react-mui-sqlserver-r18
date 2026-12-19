import { defineConfig } from "@playwright/test";

// Proving tests measure the BUILT application named by PROVING_BASE_URL (the backend's jar,
// started by CI's non-gating `proving` job) and report each value to Vortex. No browser.
export default defineConfig({
  testDir: "./tests/proving",
  testMatch: "**/*.proving.spec.ts",
  retries: 0,
  reporter: "list",
  use: { baseURL: process.env.PROVING_BASE_URL ?? "http://127.0.0.1:8080" },
});
