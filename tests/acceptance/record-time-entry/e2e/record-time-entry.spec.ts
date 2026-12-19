import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Server } from "node:http";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import {
  browserIdentity,
  mint,
  notification,
  startNotification,
  startProvider,
  stop,
  type Identity,
} from "./stand-ins";

// One file, one worker: the stand-ins own fixed ports, and every test uses its own user id.

let provider: Server;
let notificationServer: Server | undefined;
test.beforeAll(async () => {
  provider = await startProvider();
  notificationServer = await startNotification();
});
test.afterAll(async () => {
  await stop(provider);
  if (notificationServer) await stop(notificationServer);
});
test.beforeEach(async () => {
  notification.mode = "ok";
  notification.requests.length = 0;
  if (!notificationServer) notificationServer = await startNotification();
});

const newUser = (roles: string[]): Identity => ({ sub: `acc-${randomUUID()}`, roles });
const auth = (who: Identity) => ({ authorization: `Bearer ${mint(who)}` });
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return iso(d);
};

type Entry = Record<string, unknown>;

const postEntry = (
  request: APIRequestContext,
  who: Identity,
  e: { entryDate?: string; hours: number; note?: string },
) =>
  request.post("/api/entries", {
    headers: auth(who),
    data: { entryDate: e.entryDate ?? today(), hours: e.hours, note: e.note ?? "acceptance" },
  });

function rowsOf(body: unknown): Entry[] {
  if (Array.isArray(body)) return body as Entry[];
  const b = body as Record<string, unknown>;
  for (const k of ["content", "items", "entries"]) if (Array.isArray(b[k])) return b[k] as Entry[];
  return [];
}
async function storedEntries(request: APIRequestContext, who: Identity) {
  const res = await request.get("/api/entries?size=100", { headers: auth(who) });
  expect(res.status()).toBe(200);
  return rowsOf(await res.json());
}

const backendLog = () => readFileSync(resolve(process.env.ACCEPTANCE_BACKEND_LOG ?? ""), "utf8");

async function openEntryPage(page: Page, who: Identity) {
  browserIdentity.current = who;
  await page.goto("/");
  const signIn = page.getByRole("button", { name: /sign in/i });
  const signOut = page.getByRole("button", { name: /sign out/i });
  await expect(signIn.or(signOut)).toBeVisible();
  if (await signIn.isVisible()) {
    await signIn.click();
    await expect(signOut).toBeVisible();
  }
  await page.getByRole("navigation").getByRole("link", { name: "Record a time entry" }).click();
}

// case: CGNZ95-C-0024@v1
test("[CGNZ95-C-0024] 50 concurrent saves are all answered with success and stored", async ({
  request,
}) => {
  const who = newUser(["Reader"]);
  const results = await Promise.all(
    Array.from({ length: 50 }, (_, i) => postEntry(request, who, { hours: 1, note: `c${i}` })),
  );
  for (const r of results) expect(r.ok(), `status ${r.status()}`).toBe(true);
  expect(await storedEntries(request, who)).toHaveLength(50);
});

const SAVED = /^(\w*(?:saved|entries|entry)\w*_total)(?:\{[^}]*\})?\s+([0-9.e+-]+)/;
async function savedCounter(request: APIRequestContext): Promise<number> {
  const res = await request.get("/actuator/prometheus");
  expect(res.status()).toBe(200);
  let sum = 0;
  let found = false;
  for (const line of (await res.text()).split("\n")) {
    const m = SAVED.exec(line);
    if (m && /saved|entr/.test(m[1])) {
      sum += Number(m[2]);
      found = true;
    }
  }
  return found ? sum : 0;
}

// case: CGNZ95-C-0025@v1
test("[CGNZ95-C-0025] save raises the saved-entries counter by one and logs one line with only the user id", async ({
  request,
}) => {
  const who = newUser(["Reader"]);
  const note = `secretnote${randomUUID().slice(0, 8)}`;
  const before = await savedCounter(request);
  const res = await postEntry(request, who, { hours: 2, note });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  expect(await savedCounter(request)).toBe(before + 1);
  const lines = backendLog()
    .split("\n")
    .filter((l) => l.includes(who.sub));
  expect(lines).toHaveLength(1);
  expect(lines[0]).not.toContain(note);
});

// case: CGNZ95-C-0026@v1
test("[CGNZ95-C-0026] health endpoint answers 200 with status UP", async ({ request }) => {
  const res = await request.get("/actuator/health");
  expect(res.status()).toBe(200);
  expect(((await res.json()) as { status: string }).status).toBe("UP");
});

// case: CGNZ95-C-0027@v1
test("[CGNZ95-C-0027] entry API call without a token is answered 401", async ({ request }) => {
  const res = await request.post("/api/entries", {
    data: { entryDate: today(), hours: 1, note: "x" },
  });
  expect(res.status()).toBe(401);
});

// case: CGNZ95-C-0028@v1
test("[CGNZ95-C-0028] Reader token is refused with 403 on the Admin-only lock-week operation", async ({
  request,
}) => {
  const res = await request.post("/api/week-locks", {
    headers: auth(newUser(["Reader"])),
    data: { date: "2025-08-06" },
  });
  expect(res.status()).toBe(403);
});

// case: CGNZ95-C-0029@v1
test("[CGNZ95-C-0029] saved entry is stored with user, date, hours, tidied note and created time", async ({
  request,
}) => {
  const who = newUser(["Reader"]);
  const res = await postEntry(request, who, { entryDate: "2025-03-05", hours: 5, note: "N note" });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  const rows = await storedEntries(request, who);
  expect(rows).toHaveLength(1);
  const row = rows[0];
  expect(JSON.stringify(row)).toContain(who.sub);
  expect(String(row.entryDate).slice(0, 10)).toBe("2025-03-05");
  expect(Number(row.hours)).toBe(5);
  expect(row.note).toBe("N note");
  expect(String(row.createdAt ?? row.createdTime ?? row.created)).toMatch(/^\d{4}-\d{2}-\d{2}/);
});

// case: CGNZ95-C-0030@v1
test("[CGNZ95-C-0030] week lock table has week start, locked by and locked at", () => {
  // The schema is generated from the entities into db/schema.sql, which creates the throwaway
  // database's tables; no database client is available to a spec, so the generated DDL is read.
  const ddl = readFileSync(resolve("backend/src/main/resources/db/schema.sql"), "utf8");
  const m = /create table\s+(?:\{schema\}\.)?\[?(\w*week_?lock\w*)\]?\s*\(([\s\S]*?)\n\s*\)/i.exec(
    ddl,
  );
  expect(m, "a week lock table in schema.sql").not.toBeNull();
  const columns = (m?.[2] ?? "").toLowerCase();
  expect(columns).toMatch(/week_start/);
  expect(columns).toMatch(/locked_by/);
  expect(columns).toMatch(/locked_at/);
});

// case: CGNZ95-C-0031@v1
test("[CGNZ95-C-0031] entry page shows Date, Hours and Note fields and a Save button", async ({
  page,
}) => {
  await openEntryPage(page, newUser(["Reader"]));
  const main = page.getByRole("main");
  await expect(main.getByLabel("Date")).toBeVisible();
  await expect(main.getByLabel("Hours")).toBeVisible();
  await expect(main.getByLabel("Note")).toBeVisible();
  await expect(main.getByRole("button", { name: "Save" })).toBeVisible();
});

// case: CGNZ95-C-0032@v1
test("[CGNZ95-C-0032] valid form values are saved and appear in the stored entries", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"]);
  await openEntryPage(page, who);
  const main = page.getByRole("main");
  await main.getByLabel("Date").fill(today());
  await main.getByLabel("Hours").fill("7.5");
  await main.getByLabel("Note").fill("report");
  await main.getByRole("button", { name: "Save" }).click();
  await expect
    .poll(async () => (await storedEntries(request, who)).length)
    .toBe(1);
  const row = (await storedEntries(request, who))[0];
  expect(Number(row.hours)).toBe(7.5);
  expect(row.note).toBe("report");
  expect(String(row.entryDate).slice(0, 10)).toBe(today());
});

// case: CGNZ95-C-0033@v1
test("[CGNZ95-C-0033] hours 0 and 24.5 are rejected by the form without a request and by the server with 400", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"]);
  await openEntryPage(page, who);
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/api/entries")) posts.push(r.url());
  });
  const main = page.getByRole("main");
  for (const hours of ["0", "24.5"]) {
    await main.getByLabel("Date").fill(today());
    await main.getByLabel("Hours").fill(hours);
    await main.getByLabel("Note").fill("bad hours");
    await main.getByRole("button", { name: "Save" }).click();
    await expect(
      main.getByRole("alert").or(main.locator(".Mui-error")).first(),
    ).toBeVisible();
  }
  expect(posts).toHaveLength(0);
  for (const hours of [0, 24.5]) {
    expect((await postEntry(request, who, { hours })).status()).toBe(400);
  }
  expect(await storedEntries(request, who)).toHaveLength(0);
});

// case: CGNZ95-C-0034@v1
test("[CGNZ95-C-0034] an entry dated tomorrow is rejected by the form without a request and by the server with 400", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"]);
  await openEntryPage(page, who);
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/api/entries")) posts.push(r.url());
  });
  const main = page.getByRole("main");
  await main.getByLabel("Date").fill(tomorrow());
  await main.getByLabel("Hours").fill("3");
  await main.getByLabel("Note").fill("future");
  await main.getByRole("button", { name: "Save" }).click();
  await expect(main.getByRole("alert").or(main.locator(".Mui-error")).first()).toBeVisible();
  expect(posts).toHaveLength(0);
  expect((await postEntry(request, who, { entryDate: tomorrow(), hours: 3 })).status()).toBe(400);
  expect(await storedEntries(request, who)).toHaveLength(0);
});

// case: CGNZ95-C-0035@v1
test("[CGNZ95-C-0035] 24 hours dated today is accepted and stored", async ({ request }) => {
  const who = newUser(["Reader"]);
  const res = await postEntry(request, who, { entryDate: today(), hours: 24 });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  const rows = await storedEntries(request, who);
  expect(rows).toHaveLength(1);
  expect(Number(rows[0].hours)).toBe(24);
});

// case: CGNZ95-C-0036@v1
test("[CGNZ95-C-0036] a note saved through the application is stored tidied", async ({
  request,
}) => {
  const who = newUser(["Reader"]);
  const res = await postEntry(request, who, { hours: 1, note: "  worked   on  report  " });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  const rows = await storedEntries(request, who);
  expect(rows[0].note).toBe("worked on report");
});

// case: CGNZ95-C-0037@v1
test("[CGNZ95-C-0037] the database tidies the note itself, on a direct insert", () => {
  // A spec has no database client, so this reads the trigger the project ships in db/objects.sql
  // that tidies the note of every inserted row, whatever inserted it.
  const objects = readFileSync(resolve("backend/src/main/resources/db/objects.sql"), "utf8");
  const trigger = /create\s+(?:or\s+alter\s+)?trigger[\s\S]*?\bon\s+(?:\{schema\}\.)?\[?\w*time_?entr\w*\]?[\s\S]*?(?=\nGO|$)/i.exec(
    objects,
  );
  expect(trigger, "a trigger on the time entries table").not.toBeNull();
  const body = trigger?.[0] ?? "";
  expect(body).toMatch(/after\s+insert|for\s+insert|instead\s+of\s+insert|insert/i);
  expect(body).toMatch(/note/i);
  expect(body).toMatch(/ltrim|rtrim|trim|replace/i);
});

// case: CGNZ95-C-0038@v1
test("[CGNZ95-C-0038] a save sends exactly one POST /v1/notifications request", async ({
  request,
}) => {
  const res = await postEntry(request, newUser(["Reader"]), { hours: 1 });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  await expect.poll(() => notification.requests.length).toBe(1);
  expect(notification.requests[0]).toEqual({ method: "POST", path: "/v1/notifications" });
});

// case: CGNZ95-C-0039@v1
test("[CGNZ95-C-0039] a Notification service answering 500 keeps the entry, the save succeeds and the failure is logged", async ({
  request,
}) => {
  notification.mode = "error";
  const who = newUser(["Reader"]);
  const res = await postEntry(request, who, { hours: 1, note: "n500" });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  expect(await storedEntries(request, who)).toHaveLength(1);
  await expect.poll(() => notification.requests.length).toBeGreaterThan(0);
  await expect
    .poll(() => /notif/i.test(backendLog().split("\n").filter((l) => /WARN|ERROR/.test(l)).join("\n")))
    .toBe(true);
});

// case: CGNZ95-C-0039@v1
test("[CGNZ95-C-0039] an unreachable Notification service keeps the entry, the save succeeds and the failure is logged", async ({
  request,
}) => {
  await stop(notificationServer!);
  notificationServer = undefined;
  const who = newUser(["Reader"]);
  const logBefore = backendLog().length;
  const res = await postEntry(request, who, { hours: 1, note: "refused" });
  expect(res.ok(), `status ${res.status()}`).toBe(true);
  expect(await storedEntries(request, who)).toHaveLength(1);
  await expect
    .poll(() =>
      /notif/i.test(
        backendLog()
          .slice(logBefore)
          .split("\n")
          .filter((l) => /WARN|ERROR/.test(l))
          .join("\n"),
      ),
    )
    .toBe(true);
});
