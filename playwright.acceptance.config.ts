import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

// The locked acceptance suite (tests/acceptance/<capability>/). API specs under api/ call the
// backend through the frontend's /api, with Playwright's request fixture and no browser; browser
// specs under e2e/ drive Chromium. The merge gate reads one run of these per ticket, so: no
// retries, waits long enough for a sign-in on a CI runner, and a JUnit report every time.
const FRONTEND = 5181;
const BACKEND = 8181;
// The application starts with the acceptance profile on top of throwaway: the project's own
// backend/src/test/resources/application-acceptance.properties points the identity provider and
// each outside service at the stand-ins the specs start (ports 9181 to 9189). Its console log is
// written to ACCEPTANCE_BACKEND_LOG, which a spec reads to check a log line; the config sets it
// here, so every worker sees the same file. A spec needs no change to this file for either.
const BACKEND_LOG = resolve(
  process.env.ACCEPTANCE_BACKEND_LOG ?? ".vortex-results/acceptance/backend.log",
);
process.env.ACCEPTANCE_BACKEND_LOG = BACKEND_LOG;

export default defineConfig({
  testDir: "./tests/acceptance",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  forbidOnly: true,
  retries: 0,
  reporter: [
    ["list"],
    [
      "junit",
      { outputFile: process.env.ACCEPTANCE_JUNIT ?? ".vortex-results/acceptance/junit.xml" },
    ],
  ],
  use: {
    baseURL: `http://localhost:${FRONTEND}`,
    trace: "retain-on-failure",
    launchOptions: { args: ["--disable-dev-shm-usage"] },
  },
  projects: [
    { name: "api", testMatch: "**/api/**/*.spec.ts" },
    { name: "browser", testMatch: "**/e2e/**/*.spec.ts", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `APP_PROFILE=acceptance APP_LOG_FILE='${BACKEND_LOG}' BACKEND_PORT=${BACKEND} FRONTEND_PORT=${FRONTEND} bash scripts/start.sh`,
    url: `http://localhost:${FRONTEND}`,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: "pipe",
  },
});
