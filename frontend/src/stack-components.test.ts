import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The stack draws every table with MUI X Data Grid (stack.versions.yaml, the UI components layer).
// A table built from @mui/material's Table parts, or a raw <table>, leaves the stack without a
// technology request.
const tableImport =
  /from\s+["']@mui\/material\/Table\w*["']|import\s*(?:type\s*)?\{[^}]*\bTable\w*\b[^}]*\}\s*from\s+["']@mui\/material["']/;
const rawTable = /<table[\s>]/;

// The folder of this file, src/: under jsdom import.meta.url is not a file URL, but dirname is a path.
const src = import.meta.dirname;
const sources = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f),
);

describe("the stack's UI components", () => {
  it("recognises a table built from @mui/material", () => {
    expect(tableImport.test('import Table from "@mui/material/Table";')).toBe(true);
    expect(tableImport.test('import TableRow from "@mui/material/TableRow";')).toBe(true);
    expect(tableImport.test('import { Box, TableCell } from "@mui/material";')).toBe(true);
    expect(tableImport.test('import { DataGrid } from "@mui/x-data-grid";')).toBe(false);
    expect(tableImport.test('import Box from "@mui/material/Box";')).toBe(false);
    expect(rawTable.test('return <table className="x">;')).toBe(true);
    expect(rawTable.test("<TableChart />")).toBe(false);
  });

  it("draws every table with MUI X Data Grid", () => {
    const offenders = sources.filter((f) => {
      const text = readFileSync(join(src, f), "utf8");
      return tableImport.test(text) || rawTable.test(text);
    });
    expect(
      offenders,
      "these files build a table from @mui/material's Table or a raw <table>: use DataGrid from @mui/x-data-grid, which the stack pins",
    ).toEqual([]);
  });
});

// Every call to the backend goes through apiFetch in lib/api.ts, which adds the signed-in user's
// access token. A fetch written anywhere else reaches a protected API path with no token, and the
// backend answers 401 (the identity and security layer, stack.versions.yaml).
const directFetch = /(?<![\w.])fetch\s*\(|window\.fetch\s*\(|globalThis\.fetch\s*\(/;
const API_CLIENT = "lib/api.ts";

describe("the stack's identity and security", () => {
  it("recognises a call to fetch", () => {
    expect(directFetch.test('const res = await fetch("/api/entries");')).toBe(true);
    expect(directFetch.test("return window.fetch(url, init);")).toBe(true);
    expect(directFetch.test('await apiFetch("entries");')).toBe(false);
    expect(directFetch.test("queryFn: fetchEntries,")).toBe(false);
    expect(directFetch.test("const entries = await fetchEntries();")).toBe(false);
  });

  it("calls the backend only through apiFetch, which carries the token", () => {
    const offenders = sources.filter(
      (f) =>
        f.replaceAll("\\", "/") !== API_CLIENT &&
        directFetch.test(readFileSync(join(src, f), "utf8")),
    );
    expect(
      offenders,
      "these files call fetch themselves: call the backend with apiFetch from lib/api.ts, which adds the access token",
    ).toEqual([]);
  });
});
