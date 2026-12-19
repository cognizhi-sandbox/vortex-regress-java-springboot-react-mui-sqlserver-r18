import { defineConfig } from "vitest/config";

// The repository's own scripts' tests (.vortex/, scripts/). The services have their own runners:
// Maven in backend/, Vitest in frontend/. The locked acceptance suite runs only through
// test:acceptance, never here.
export default defineConfig({
  test: {
    include: [".vortex/**/*.test.mjs", "scripts/**/*.test.mjs"],
    exclude: ["**/node_modules/**", "tests/acceptance/**"],
  },
});
