// The replay's repeat runs limit scripts/test-evidence.sh to the ticket's own test files
// (VORTEX_REPLAY_FILES, from .vortex/tdd-verify.sh version 3). Run by the root's `npm test`.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const script = join(dirname(fileURLToPath(import.meta.url)), "test-selection.sh");
const select = (files) =>
  spawnSync("bash", [script], {
    encoding: "utf8",
    env: { ...process.env, VORTEX_REPLAY_FILES: files },
  }).stdout;

describe("test-selection.sh", () => {
  it("runs everything when no file list is given", () => {
    expect(
      spawnSync("bash", [script], { encoding: "utf8", env: { PATH: process.env.PATH } }).stdout,
    ).toBe("all\n");
    expect(select("")).toBe("all\n");
  });

  it("runs everything when the ticket changed no test file", () => {
    expect(select("backend/src/main/java/com/example/app/entry/Entry.java\nREADME.md")).toBe(
      "all\n",
    );
  });

  it("names each runner's own test files, and nothing for a runner with none", () => {
    const files = [
      "backend/src/test/java/com/example/app/entry/EntryControllerTest.java",
      "backend/src/test/java/com/example/app/entry/EntryRepositoryTest.java",
      "backend/src/main/java/com/example/app/entry/Entry.java",
      "frontend/src/pages/EntriesPage.test.tsx",
      "frontend/src/lib/hours.test.ts",
      "frontend/src/pages/EntriesPage.tsx",
      "e2e/entries.spec.ts",
    ].join("\n");
    expect(select(files)).toBe(
      "EntryControllerTest*,EntryRepositoryTest*\nsrc/pages/EntriesPage.test.tsx src/lib/hours.test.ts\ne2e/entries.spec.ts\n",
    );
    expect(select("frontend/src/lib/hours.test.ts")).toBe("\nsrc/lib/hours.test.ts\n\n");
  });

  it("selects every name Surefire runs by default, and leaves out helpers", () => {
    const files = [
      "backend/src/test/java/com/example/app/entry/EntryTests.java",
      "backend/src/test/java/com/example/app/entry/TestClock.java",
      "backend/src/test/java/com/example/app/entry/HoursTestCase.java",
      "backend/src/test/java/com/example/app/entry/EntryFixtures.java",
    ].join("\n");
    expect(select(files)).toBe("EntryTests*,TestClock*,HoursTestCase*\n\n\n");
  });
});
