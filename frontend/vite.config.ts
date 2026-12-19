import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Where the backend answers: scripts/start.sh sets BACKEND_PORT, 8080 by default. */
const BACKEND = `http://127.0.0.1:${process.env.BACKEND_PORT ?? "8080"}`;

/**
 * Sends `<base>api/...` to the backend's `/api/...`, and `<base>actuator/...` (health and
 * metrics, which the acceptance suite reads at the frontend's address) to `/actuator/...`. The
 * base is known only once the command line is read (the preview serves under a path of its own),
 * so the proxy is set here.
 */
function backendProxy(): Plugin {
  return {
    name: "backend-proxy",
    config(config) {
      const base = config.base ?? "/";
      const root = base.endsWith("/") ? base : `${base}/`;
      const proxy = Object.fromEntries(
        ["api", "actuator"].map((name) => {
          const prefix = `${root}${name}/`;
          return [
            prefix,
            {
              target: BACKEND,
              changeOrigin: true,
              rewrite: (path: string) => `/${name}/${path.slice(prefix.length)}`,
            },
          ];
        }),
      );
      return { server: { proxy } };
    },
  };
}

export default defineConfig({
  plugins: [react(), backendProxy()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // The locked acceptance suite runs on its own (the root's test:acceptance), never here.
    exclude: ["node_modules/**", "dist/**", "../tests/acceptance/**"],
  },
});
