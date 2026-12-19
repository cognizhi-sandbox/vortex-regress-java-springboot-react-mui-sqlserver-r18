// scripts/retry.sh runs a download step again when it fails. Run by the root's `npm test`.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const script = join(dirname(fileURLToPath(import.meta.url)), "retry.sh");
const run = (command, env = {}) =>
  spawnSync("bash", [script, command], {
    encoding: "utf8",
    env: { PATH: process.env.PATH, RETRY_DELAY: "0", ...env },
  });

describe("retry.sh", () => {
  it("runs a passing command once", () => {
    const dir = mkdtempSync(join(tmpdir(), "retry-"));
    const r = run(`echo x >> ${dir}/count`);
    expect(r.status).toBe(0);
    expect(readFileSync(join(dir, "count"), "utf8")).toBe("x\n");
  });

  it("passes when a later attempt passes", () => {
    const dir = mkdtempSync(join(tmpdir(), "retry-"));
    const r = run(`echo x >> ${dir}/count; [ $(wc -l < ${dir}/count) -ge 2 ]`);
    expect(r.status).toBe(0);
    expect(readFileSync(join(dir, "count"), "utf8")).toBe("x\nx\n");
    expect(r.stderr).toContain("[retry] attempt 1 of 3 failed (exit status 1)");
  });

  it("gives up after the last attempt with that attempt's exit status", () => {
    const dir = mkdtempSync(join(tmpdir(), "retry-"));
    const r = run(`echo x >> ${dir}/count; exit 7`, { RETRY_ATTEMPTS: "2" });
    expect(r.status).toBe(7);
    expect(readFileSync(join(dir, "count"), "utf8")).toBe("x\nx\n");
    expect(r.stderr).toContain("[retry] gave up after 2 attempts: exit status 7");
  });

  it("refuses anything but one command", () => {
    expect(spawnSync("bash", [script], { encoding: "utf8" }).status).toBe(2);
  });
});
