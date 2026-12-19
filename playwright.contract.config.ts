import { defineConfig } from "@playwright/test";

// Contract tests (Vortex PRD 111 FR-IC-107), the `test-contract` command: the API specs under
// tests/contract/<interface key>/ (written in a ticket) and tests/acceptance/contract/<interface
// key>/ (the locked acceptance suite's). A spec of an interface the product calls calls its stub at
// VORTEX_STUB_URL_<KEY>, which checks each request against the contract; a spec of one the product
// provides calls VORTEX_CONTRACT_BASE_URL, where Vortex's contract check starts the product. No web
// server and no browser: the check starts what the specs need, and each spec is skipped without
// its address.
export default defineConfig({
  testDir: "./tests",
  testMatch: ["**/tests/contract/**/*.spec.ts", "**/tests/acceptance/contract/**/*.spec.ts"],
  timeout: 30_000,
  forbidOnly: true,
  retries: 0,
  reporter: [["list"]],
  use: { launchOptions: { args: ["--disable-dev-shm-usage"] } },
});
