#!/usr/bin/env node
/**
 * The version check (Vortex PRD 110 FR-GP-32, PRD 116 FR-ST-09). `stack.versions.yaml` is the one
 * place this project's component versions are declared. This fails, naming the entry, when a
 * project file says otherwise, and when a dependency has a version of its own that the file does
 * not list:
 *
 * - backend/pom.xml: the Spring Boot parent, and every dependency, plugin and imported BOM that
 *   writes a version (`${property}` read from the pom's properties). A dependency with no version
 *   takes the version Spring Boot's BOMs manage, and a component of stack.versions.yaml that the
 *   pom does not write is checked against those BOMs, read from the local Maven repository that
 *   `install` fills. The Java major and the Maven wrapper's version too.
 * - package.json and frontend/package.json, with their lockfiles: every dependency is listed,
 *   exact, and resolved at that version.
 * - The Dockerfile, Compose and CI files: every image, the Node.js and Java versions.
 *
 * Bound to the `check-versions` command, and called by `verify`, so it runs with no Vortex
 * present. Change a version in `stack.versions.yaml` and in every file that follows from it, in
 * one change.
 *
 *   node .vortex/check-versions.mjs [project root]
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const root = process.argv[2] ?? ".";
const problems = [];

function read(path) {
  const full = join(root, path);
  return existsSync(full) ? readFileSync(full, "utf8") : null;
}

/** A YAML scalar as written: quotes removed. */
function unquote(text) {
  const t = text.trim();
  return /^(["']).*\1$/.test(t) ? t.slice(1, -1) : t;
}

/**
 * `components:` of stack.versions.yaml, one `  name: version` per line. A Maven component is
 * named by its `group:artifact` in quotes.
 */
function parseComponents(text) {
  const out = new Map();
  let inComponents = false;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+#.*$/, "");
    if (/^components:\s*$/.test(line)) {
      inComponents = true;
      continue;
    }
    if (/^\S/.test(line)) inComponents = false;
    if (!inComponents) continue;
    const m = /^ {2}("[^"]+"|'[^']+'|[^\s:#"']+):\s*(\S.*)$/.exec(line);
    if (m) out.set(unquote(m[1]), unquote(m[2]));
  }
  return out;
}

// ---- Maven ------------------------------------------------------------------------------------

/** The text of each `<tag>...</tag>` directly inside `xml` (no nesting of the same tag). */
function elements(xml, tag) {
  return [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]);
}

function text(xml, tag) {
  const m = new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`).exec(xml);
  return m ? m[1] : undefined;
}

/** The pom without comments, so a commented-out dependency is not read. */
function stripComments(xml) {
  return xml.replace(/<!--[\s\S]*?-->/g, "");
}

/** `<properties>` of a pom, as a map. */
function properties(xml) {
  const out = new Map();
  for (const block of elements(xml, "properties")) {
    for (const m of block.matchAll(/<([\w.-]+)>\s*([^<]*?)\s*<\/\1>/g)) out.set(m[1], m[2]);
  }
  return out;
}

function resolve(value, props) {
  return value?.replace(/\$\{([^}]+)\}/g, (all, name) => props.get(name) ?? all);
}

/**
 * The coordinates a pom names with their versions: `{ coord, version, written }`, where
 * `written` is false when the pom leaves the version to a BOM.
 */
function pomEntries(pomText) {
  const xml = stripComments(pomText);
  const props = properties(xml);
  const out = [];
  const add = (block, kind) => {
    const g =
      text(block, "groupId") ?? (kind === "plugin" ? "org.apache.maven.plugins" : undefined);
    const a = text(block, "artifactId");
    if (!g || !a) return;
    const raw = text(block, "version");
    out.push({
      coord: `${g}:${a}`,
      version: resolve(raw, props),
      written: raw !== undefined,
      import: text(block, "scope") === "import",
    });
  };
  // Plugins first, with the dependencies a plugin declares inside it, then the rest.
  let rest = xml;
  for (const plugin of elements(xml, "plugin")) {
    const deps = elements(plugin, "dependency");
    add(plugin.replace(/<dependencies>[\s\S]*<\/dependencies>/, ""), "plugin");
    for (const d of deps) add(d, "dependency");
    rest = rest.replace(plugin, "");
  }
  for (const d of elements(rest, "dependency")) add(d, "dependency");
  return { entries: out, props, parent: parentOf(xml) };
}

function parentOf(xml) {
  const block = elements(xml, "parent")[0];
  if (!block) return null;
  return {
    coord: `${text(block, "groupId")}:${text(block, "artifactId")}`,
    version: text(block, "version"),
  };
}

/** Where the local Maven repository is: MAVEN_REPO_LOCAL, else ~/.m2/repository. */
function mavenRepo() {
  return process.env.MAVEN_REPO_LOCAL ?? join(homedir(), ".m2", "repository");
}

function repoPom(coord, version) {
  const [g, a] = coord.split(":");
  const path = join(mavenRepo(), ...g.split("."), a, version, `${a}-${version}.pom`);
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

/**
 * The versions a BOM manages, with the BOMs it imports, read from the local repository.
 * Properties come from the BOM and its parents. Missing poms are named in `missing`.
 */
function managedVersions(coord, version, out = new Map(), missing = [], seen = new Set()) {
  const key = `${coord}:${version}`;
  if (seen.has(key)) return { managed: out, missing };
  seen.add(key);
  const chain = [];
  let at = { coord, version };
  while (at) {
    const pom = repoPom(at.coord, at.version);
    if (pom === null) {
      missing.push(`${at.coord}:${at.version}`);
      break;
    }
    const xml = stripComments(pom);
    chain.push(xml);
    at = parentOf(xml);
  }
  const props = new Map();
  for (const xml of [...chain].reverse()) for (const [k, v] of properties(xml)) props.set(k, v);
  props.set("project.version", version);
  // Maven's rule: a BOM's own entries win over those of the BOMs it imports.
  const imports = [];
  for (const xml of chain) {
    for (const dm of elements(xml, "dependencyManagement")) {
      for (const d of elements(dm, "dependency")) {
        const c = `${text(d, "groupId")}:${text(d, "artifactId")}`;
        const v = resolve(text(d, "version"), props);
        if (!v || v.includes("${")) continue;
        if (text(d, "scope") === "import") imports.push([c, v]);
        else if (!out.has(c)) out.set(c, v);
      }
    }
  }
  // The plugins a parent pom manages (Spring Boot's own plugin, among others).
  for (const xml of chain) {
    for (const pm of elements(xml, "pluginManagement")) {
      for (const p of elements(pm, "plugin")) {
        const head = p.replace(/<dependencies>[\s\S]*<\/dependencies>/, "");
        const c = `${text(head, "groupId") ?? "org.apache.maven.plugins"}:${text(head, "artifactId")}`;
        const v = resolve(text(head, "version"), props);
        if (v && !v.includes("${") && !out.has(c)) out.set(c, v);
      }
    }
  }
  for (const [c, v] of imports) managedVersions(c, v, out, missing, seen);
  return { managed: out, missing };
}

function checkMaven(versions) {
  const pomText = read("backend/pom.xml");
  if (pomText === null) {
    problems.push("backend/pom.xml is missing");
    return;
  }
  const { entries, props, parent } = pomEntries(pomText);
  const listed = (coord) => versions.get(coord);
  const pinned = new Set();

  if (!parent) problems.push("backend/pom.xml has no parent: the Spring Boot parent manages it");
  else {
    pinned.add(parent.coord);
    const want = listed(parent.coord);
    if (want === undefined) {
      problems.push(
        `${parent.coord}: backend/pom.xml's parent, and stack.versions.yaml does not list it`,
      );
    } else if (want !== parent.version) {
      problems.push(
        `${parent.coord}: backend/pom.xml says ${parent.version}, stack.versions.yaml says ${want}`,
      );
    }
  }

  for (const e of entries) {
    if (!e.written) continue;
    pinned.add(e.coord);
    const want = listed(e.coord);
    if (want === undefined) {
      problems.push(
        `${e.coord}: backend/pom.xml pins ${e.version}, and stack.versions.yaml does not list it (an unmanaged dependency: list it, or leave its version to Spring Boot)`,
      );
    } else if (want !== e.version) {
      problems.push(
        `${e.coord}: backend/pom.xml says ${e.version}, stack.versions.yaml says ${want}`,
      );
    }
  }

  // The BOMs: the parent's, and those the pom imports.
  const managed = new Map();
  const missing = [];
  if (parent) managedVersions(parent.coord, parent.version, managed, missing);
  for (const e of entries.filter((x) => x.import && x.version)) {
    managedVersions(e.coord, e.version, managed, missing);
  }
  if (missing.length > 0) {
    problems.push(
      `the local Maven repository (${mavenRepo()}) does not hold ${missing.join(", ")}: run the install command first`,
    );
    return;
  }
  for (const e of entries) {
    if (!e.written && !managed.has(e.coord)) {
      problems.push(`${e.coord}: backend/pom.xml gives it no version and no BOM manages it`);
    }
  }
  for (const [coord, want] of versions) {
    if (!coord.includes(":") || pinned.has(coord)) continue;
    const got = managed.get(coord);
    if (got === undefined) {
      problems.push(
        `${coord}: stack.versions.yaml lists it, and neither backend/pom.xml nor its BOMs pin it`,
      );
    } else if (got !== want) {
      problems.push(`${coord}: Spring Boot's BOM manages ${got}, stack.versions.yaml says ${want}`);
    }
  }

  const java = versions.get("java");
  if (java !== undefined && props.get("java.version") !== java.split(".")[0]) {
    problems.push(
      `java: backend/pom.xml's java.version is ${props.get("java.version")}, stack.versions.yaml says ${java}`,
    );
  }
  const maven = versions.get("maven");
  const wrapper = read("backend/.mvn/wrapper/maven-wrapper.properties") ?? "";
  const m = /apache-maven\/([\d.]+)\//.exec(wrapper);
  if (maven !== undefined && m?.[1] !== maven) {
    problems.push(
      `maven: the Maven wrapper uses ${m?.[1] ?? "(none)"}, stack.versions.yaml says ${maven}`,
    );
  }
}

// ---- npm --------------------------------------------------------------------------------------

function checkNpm(versions, folder) {
  const prefix = folder === "." ? "" : `${folder}/`;
  const pkgText = read(`${prefix}package.json`);
  const lockText = read(`${prefix}package-lock.json`);
  if (pkgText === null) return problems.push(`${prefix}package.json is missing`);
  if (lockText === null)
    return problems.push(`${prefix}package-lock.json is missing: run npm install`);
  const pkg = JSON.parse(pkgText);
  const lock = JSON.parse(lockText);
  for (const [name, wanted] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
    const want = versions.get(name);
    if (want === undefined) {
      problems.push(
        `${name}: ${prefix}package.json pins ${wanted}, and stack.versions.yaml does not list it (an unmanaged dependency)`,
      );
      continue;
    }
    if (wanted !== want) {
      problems.push(
        `${name}: ${prefix}package.json says ${wanted}, stack.versions.yaml says ${want}`,
      );
    }
    const locked = lock.packages?.[`node_modules/${name}`]?.version;
    if (locked !== want) {
      problems.push(
        `${name}: ${prefix}package-lock.json resolves ${locked ?? "nothing"}, stack.versions.yaml says ${want}`,
      );
    }
  }
  const npm = versions.get("npm");
  const declaredNpm = /^npm@(.+)$/.exec(pkg.packageManager ?? "")?.[1];
  if (npm !== undefined && declaredNpm !== npm) {
    problems.push(
      `npm: ${prefix}package.json's packageManager is ${pkg.packageManager ?? "unset"}, stack.versions.yaml says npm@${npm}`,
    );
  }
  const node = versions.get("node");
  if (node !== undefined && pkg.engines?.node !== node) {
    problems.push(
      `node: ${prefix}package.json's engines.node is ${pkg.engines?.node ?? "unset"}, stack.versions.yaml says ${node}`,
    );
  }
}

/** Every listed npm package is pinned by one of the package.json files. */
function checkNpmListed(versions) {
  const pinned = new Set();
  for (const path of ["package.json", "frontend/package.json"]) {
    const pkg = JSON.parse(read(path) ?? "{}");
    for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }))
      pinned.add(name);
  }
  for (const name of versions.keys()) {
    if (TOOLS.has(name) || name.endsWith("-image") || name.includes(":")) continue;
    if (!pinned.has(name)) {
      problems.push(`${name}: stack.versions.yaml lists it, and no package.json pins it`);
    }
  }
}

// ---- Images, CI -------------------------------------------------------------------------------

/** Components that are not packages: runtimes, tools and the database. */
const TOOLS = new Set(["java", "maven", "node", "npm", "postgresql", "sqlserver"]);

function checkFiles(versions) {
  const dockerfile = read("Dockerfile");
  if (dockerfile === null) problems.push("Dockerfile is missing");
  const ciFiles = [".github/workflows/ci.yml"]
    .map((path) => ({ path, text: read(path) }))
    .filter((f) => f.text !== null);
  const compose = read("compose.yaml") ?? "";

  for (const [name, version] of versions) {
    if (/^\^|^~|^>|^<|\*|\.x(\.|$)/.test(version)) {
      problems.push(`${name}: "${version}" in stack.versions.yaml is a range; give one version`);
    }
    if (!name.endsWith("-image")) continue;
    const repo = version.split(/[:@]/)[0];
    const refs = [];
    for (const m of (dockerfile ?? "").matchAll(/^\s*from\s+(?:--\S+\s+)*(\S+)/gim)) {
      refs.push({ where: "the Dockerfile", ref: m[1] });
    }
    for (const f of [{ path: "compose.yaml", text: compose }, ...ciFiles]) {
      for (const m of f.text.matchAll(/^\s*(?:-\s*)?(?:image|name):\s*["']?(\S+?)["']?\s*$/gm)) {
        refs.push({ where: f.path, ref: m[1] });
      }
    }
    const uses = refs.filter((r) => r.ref.split(/[:@]/)[0] === repo);
    if (uses.length === 0) problems.push(`${name}: nothing uses ${repo}`);
    for (const u of uses) {
      if (u.ref !== version)
        problems.push(`${name}: ${u.where} uses ${u.ref}, stack.versions.yaml says ${version}`);
    }
  }

  const node = versions.get("node");
  const java = versions.get("java");
  let nodeSeen = 0;
  let javaSeen = 0;
  for (const f of ciFiles) {
    for (const m of f.text.matchAll(/node-version:\s*["']?([\w.-]+)/g)) {
      nodeSeen += 1;
      if (m[1] !== node)
        problems.push(`node: ${f.path} sets ${m[1]}, stack.versions.yaml says ${node}`);
    }
    for (const m of f.text.matchAll(/java-version:\s*["']?([\w.-]+)/g)) {
      javaSeen += 1;
      // setup-java's Corretto takes a major version: the images carry the exact one.
      if (m[1] !== java?.split(".")[0]) {
        problems.push(`java: ${f.path} sets ${m[1]}, stack.versions.yaml says ${java}`);
      }
    }
  }
  if (node !== undefined && nodeSeen === 0) problems.push("node: no CI file sets node-version");
  if (java !== undefined && javaSeen === 0) problems.push("java: no CI file sets java-version");
  const javaImage = versions.get("corretto-image");
  if (
    java !== undefined &&
    javaImage &&
    !javaImage.startsWith(`amazoncorretto:${java.split(".").slice(0, 3).join(".")}@`)
  ) {
    problems.push(`java: corretto-image is ${javaImage}, stack.versions.yaml says java ${java}`);
  }
  const nodeImage = versions.get("node-image");
  if (node !== undefined && nodeImage && !nodeImage.startsWith(`node:${node}-`)) {
    problems.push(`node: node-image is ${nodeImage}, stack.versions.yaml says node ${node}`);
  }
}

// ---- Main -------------------------------------------------------------------------------------

const versionText = read("stack.versions.yaml");
if (versionText === null) problems.push("stack.versions.yaml is missing");
const versions = parseComponents(versionText ?? "");
if (versionText !== null && versions.size === 0) {
  problems.push("stack.versions.yaml lists no components under `components:` (one per line)");
}
checkMaven(versions);
checkNpm(versions, ".");
checkNpm(versions, "frontend");
checkNpmListed(versions);
checkFiles(versions);

if (problems.length > 0) {
  console.error("check-versions: the project's files disagree with stack.versions.yaml:");
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`check-versions: ${versions.size} components agree with stack.versions.yaml`);
