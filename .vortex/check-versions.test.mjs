// The version check against this project and against copies of it with one file changed. Run
// by the root's `npm test`, after install (the check reads Spring Boot's BOMs from the local
// Maven repository).
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const project = join(dirname(fileURLToPath(import.meta.url)), "..");
const script = join(project, ".vortex", "check-versions.mjs");
const FILES = [
  "stack.versions.yaml",
  "backend/pom.xml",
  "backend/.mvn/wrapper/maven-wrapper.properties",
  "package.json",
  "package-lock.json",
  "frontend/package.json",
  "frontend/package-lock.json",
  "Dockerfile",
  "compose.yaml",
  ".github/workflows/ci.yml",
];

let copy = null;
afterEach(() => {
  if (copy) rmSync(copy, { recursive: true, force: true });
  copy = null;
});

/** A copy of the files the check reads, with `edit` applied to one of them. */
function copyWith(path, edit) {
  copy = mkdtempSync(join(tmpdir(), "check-versions-"));
  for (const f of FILES) cpSync(join(project, f), join(copy, f), { recursive: true });
  const target = join(copy, path);
  writeFileSync(target, edit(readFileSync(target, "utf8")));
  return copy;
}

function check(root) {
  const r = spawnSync(process.execPath, [script, root], { encoding: "utf8" });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

describe("check-versions", () => {
  it("passes on this project", () => {
    const r = check(project);
    expect(r.out).toContain("agree with stack.versions.yaml");
    expect(r.status).toBe(0);
  });

  it("names the entry when backend/pom.xml drifts", () => {
    const r = check(
      copyWith("backend/pom.xml", (t) =>
        t.replace("<springdoc.version>3.2.1<", "<springdoc.version>3.2.0<"),
      ),
    );
    expect(r.status).toBe(1);
    expect(r.out).toContain(
      "org.springdoc:springdoc-openapi-starter-webmvc-ui: backend/pom.xml says 3.2.0, stack.versions.yaml says 3.2.1",
    );
  });

  it("names the entry when a listed version is not the one Spring Boot's BOM manages", () => {
    const r = check(
      copyWith("stack.versions.yaml", (t) =>
        t.replace(
          '"org.hibernate.orm:hibernate-core": 7.4.15.Final',
          '"org.hibernate.orm:hibernate-core": 7.4.14.Final',
        ),
      ),
    );
    expect(r.status).toBe(1);
    expect(r.out).toContain(
      "org.hibernate.orm:hibernate-core: Spring Boot's BOM manages 7.4.15.Final",
    );
  });

  it("names the entry when frontend/package.json drifts", () => {
    const r = check(
      copyWith("frontend/package.json", (t) => t.replace('"zod": "4.6.7"', '"zod": "4.6.6"')),
    );
    expect(r.status).toBe(1);
    expect(r.out).toContain(
      "zod: frontend/package.json says 4.6.6, stack.versions.yaml says 4.6.7",
    );
  });

  it("fails on a dependency whose version stack.versions.yaml does not list", () => {
    const r = check(
      copyWith("backend/pom.xml", (t) =>
        t.replace(
          "<dependencies>",
          "<dependencies>\n    <dependency><groupId>com.github.ben-manes.caffeine</groupId><artifactId>caffeine</artifactId><version>3.3.1</version></dependency>",
        ),
      ),
    );
    expect(r.status).toBe(1);
    expect(r.out).toContain(
      "com.github.ben-manes.caffeine:caffeine: backend/pom.xml pins 3.3.1, and stack.versions.yaml does not list it",
    );
  });

  it("fails on an npm package stack.versions.yaml does not list", () => {
    const r = check(
      copyWith("frontend/package.json", (t) =>
        t.replace('"dependencies": {', '"dependencies": {\n    "left-pad": "1.3.0",'),
      ),
    );
    expect(r.status).toBe(1);
    expect(r.out).toContain(
      "left-pad: frontend/package.json pins 1.3.0, and stack.versions.yaml does not list it",
    );
  });
});
