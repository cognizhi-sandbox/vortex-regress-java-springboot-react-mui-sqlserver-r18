import { defineConfig, devices } from "@playwright/test";

// The end-to-end tests: the whole application, started by scripts/start.sh on ports of its own,
// so a running `start` never absorbs a test run. The locked acceptance suite is left out: it has
// its own config.
const FRONTEND = 5180;
const BACKEND = 8180;

export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["tests/acceptance/**"],
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${FRONTEND}`,
    trace: "retain-on-failure",
    // An agent container has a small /dev/shm, where Chromium hangs.
    launchOptions: { args: ["--disable-dev-shm-usage"] },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `BACKEND_PORT=${BACKEND} FRONTEND_PORT=${FRONTEND} bash scripts/start.sh`,
    url: `http://localhost:${FRONTEND}`,
    reuseExistingServer: false,
    // A cold start compiles the backend and starts its database.
    timeout: 300_000,
    stdout: "pipe",
  },
});
