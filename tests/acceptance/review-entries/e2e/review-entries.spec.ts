import { randomUUID } from "node:crypto";
import type { Server } from "node:http";

import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import {
  browserIdentity,
  holidays,
  mint,
  startHolidays,
  startProvider,
  stop,
  type Identity,
} from "./stand-ins";

// One file, one worker: the stand-in provider and the Holidays stand-in own fixed ports, and
// every test uses its own user ids and dates, so tests do not see one another's data.

let provider: Server;
let holidaysServer: Server;
test.beforeAll(async () => {
  provider = await startProvider();
  holidaysServer = await startHolidays();
});
test.afterAll(async () => {
  await stop(provider);
  await stop(holidaysServer);
});
test.beforeEach(() => {
  holidays.mode = "ok";
  holidays.requests.length = 0;
});

const newUser = (roles: string[], country?: string): Identity => ({
  sub: `acc-${randomUUID()}`,
  roles,
  country,
});
const auth = (who: Identity) => ({ authorization: `Bearer ${mint(who)}` });
const tag = () => randomUUID().slice(0, 8);

type Entry = Record<string, unknown>;

async function addEntry(
  request: APIRequestContext,
  who: Identity,
  e: { entryDate: string; hours: number; note?: string },
) {
  return request.post("/api/entries", {
    headers: auth(who),
    data: { entryDate: e.entryDate, hours: e.hours, note: e.note ?? "acceptance" },
  });
}
async function seed(
  request: APIRequestContext,
  who: Identity,
  e: { entryDate: string; hours: number; note?: string },
) {
  const res = await addEntry(request, who, e);
  expect(res.ok(), `seeding ${e.entryDate}: ${res.status()}`).toBe(true);
  return (await res.json()) as Entry;
}
function rowsOf(body: unknown): Entry[] {
  if (Array.isArray(body)) return body as Entry[];
  const b = body as Record<string, unknown>;
  for (const k of ["content", "items", "entries"]) if (Array.isArray(b[k])) return b[k] as Entry[];
  return [];
}
async function listEntries(request: APIRequestContext, who: Identity, query = "") {
  const res = await request.get(`/api/entries?size=100${query}`, { headers: auth(who) });
  return { res, rows: res.ok() ? rowsOf(await res.json()) : [] };
}
async function dailyTotals(request: APIRequestContext, who: Identity, query = "") {
  const res = await request.get(`/api/entries/daily-totals${query}`, { headers: auth(who) });
  expect(res.status()).toBe(200);
  const body = (await res.json()) as unknown;
  return rowsOf(body).map((r) => ({
    date: String(r.entryDate ?? r.date ?? r.day).slice(0, 10),
    total: Number(r.totalHours ?? r.total ?? r.hours),
  }));
}
async function lockWeek(request: APIRequestContext, who: Identity, date: string) {
  return request.post("/api/week-locks", { headers: auth(who), data: { date } });
}

async function openSignedIn(page: Page, who: Identity) {
  browserIdentity.current = who;
  await page.goto("/");
  const signIn = page.getByRole("button", { name: /sign in/i });
  const signOut = page.getByRole("button", { name: /sign out/i });
  await expect(signIn.or(signOut)).toBeVisible();
  if (await signIn.isVisible()) {
    await signIn.click();
    await expect(signOut).toBeVisible();
  }
}
const openReview = (page: Page) =>
  page.getByRole("navigation").getByRole("link", { name: "Review entries" }).click();
const bars = (page: Page) => page.locator(".MuiBarElement-root");
const everyone = (page: Page) =>
  page
    .getByRole("switch", { name: "Everyone's entries" })
    .or(page.getByRole("checkbox", { name: "Everyone's entries" }))
    .or(page.getByRole("button", { name: "Everyone's entries" }))
    .or(page.getByLabel("Everyone's entries"));
/** The notes, in the order their rows appear in the table. */
async function rowOrder(page: Page, notes: string[]) {
  const texts = await page.getByRole("row").allInnerTexts();
  return notes
    .map((n) => ({ n, i: texts.findIndex((t) => t.includes(n)) }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)
    .map((x) => x.n);
}

// case: CGNZ95-C-0006@v1
test("[CGNZ95-C-0006] review page, table and chart render within 3 seconds", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"]);
  const t = tag();
  await seed(request, who, { entryDate: "2026-02-02", hours: 3, note: `a${t}` });
  await seed(request, who, { entryDate: "2026-02-03", hours: 4, note: `b${t}` });
  await seed(request, who, { entryDate: "2026-02-04", hours: 5, note: `c${t}` });
  await openSignedIn(page, who);
  const start = Date.now();
  await openReview(page);
  await expect(page.getByRole("row").filter({ hasText: `a${t}` })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: `c${t}` })).toBeVisible();
  await expect(bars(page).first()).toBeVisible();
  expect(Date.now() - start).toBeLessThan(3000);
});

// case: CGNZ95-C-0007@v1
test("[CGNZ95-C-0007] daily view totals one user's entries on a date", async ({ request }) => {
  const a = newUser(["Reader"]);
  await seed(request, a, { entryDate: "2026-03-02", hours: 3 });
  await seed(request, a, { entryDate: "2026-03-02", hours: 4 });
  const rows = await dailyTotals(request, a);
  const row = rows.find((r) => r.date === "2026-03-02");
  expect(row?.total).toBe(7);
});

// case: CGNZ95-C-0008@v1
test("[CGNZ95-C-0008] daily view totals across everyone sums all users", async ({ request }) => {
  const a = newUser(["Reader"]);
  const b = newUser(["Reader"]);
  const admin = newUser(["Admin"]);
  await seed(request, a, { entryDate: "2026-03-09", hours: 3 });
  await seed(request, b, { entryDate: "2026-03-09", hours: 5 });
  const rows = await dailyTotals(request, admin, "?scope=all");
  const row = rows.find((r) => r.date === "2026-03-09");
  expect(row?.total).toBe(8);
});

// case: CGNZ95-C-0009@v1
test("[CGNZ95-C-0009] entries table lists latest date first by default", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"]);
  const t = tag();
  await seed(request, who, { entryDate: "2026-03-02", hours: 1, note: `d02${t}` });
  await seed(request, who, { entryDate: "2026-03-04", hours: 1, note: `d04${t}` });
  await seed(request, who, { entryDate: "2026-03-03", hours: 1, note: `d03${t}` });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(page.getByRole("row").filter({ hasText: `d02${t}` })).toBeVisible();
  expect(await rowOrder(page, [`d02${t}`, `d03${t}`, `d04${t}`])).toEqual([
    `d04${t}`,
    `d03${t}`,
    `d02${t}`,
  ]);
});

// case: CGNZ95-C-0010@v1
test("[CGNZ95-C-0010] sorting the table by hours reorders rows", async ({ page, request }) => {
  const who = newUser(["Reader"]);
  const t = tag();
  await seed(request, who, { entryDate: "2026-03-10", hours: 2, note: `h2${t}` });
  await seed(request, who, { entryDate: "2026-03-11", hours: 8, note: `h8${t}` });
  await seed(request, who, { entryDate: "2026-03-12", hours: 5, note: `h5${t}` });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(page.getByRole("row").filter({ hasText: `h2${t}` })).toBeVisible();
  const all = [`h2${t}`, `h5${t}`, `h8${t}`];
  const header = page.getByRole("columnheader", { name: /hours/i });
  await header.click();
  await expect.poll(() => rowOrder(page, all)).toEqual([`h2${t}`, `h5${t}`, `h8${t}`]);
  await header.click();
  await expect.poll(() => rowOrder(page, all)).toEqual([`h8${t}`, `h5${t}`, `h2${t}`]);
});

// case: CGNZ95-C-0011@v1
test("[CGNZ95-C-0011] chart shows one total per day from the view", async ({ page, request }) => {
  const who = newUser(["Reader"]);
  await seed(request, who, { entryDate: "2026-04-06", hours: 3 });
  await seed(request, who, { entryDate: "2026-04-06", hours: 4 });
  await seed(request, who, { entryDate: "2026-04-07", hours: 4 });
  await seed(request, who, { entryDate: "2026-04-08", hours: 2 });
  const rows = (await dailyTotals(request, who)).sort((x, y) => x.date.localeCompare(y.date));
  expect(rows).toEqual([
    { date: "2026-04-06", total: 7 },
    { date: "2026-04-07", total: 4 },
    { date: "2026-04-08", total: 2 },
  ]);
  await openSignedIn(page, who);
  await openReview(page);
  await expect(bars(page)).toHaveCount(3);
});

const holidayMark = (page: Page) =>
  page
    .getByText(holidays.name)
    .or(page.locator(`[aria-label*="${holidays.name}" i], [title*="${holidays.name}" i]`))
    .or(page.locator('[aria-label*="public holiday" i], [title*="public holiday" i]'));

// case: CGNZ95-C-0012@v1
test("[CGNZ95-C-0012] public holiday on a charted date is marked", async ({ page, request }) => {
  const who = newUser(["Reader"], "NL");
  await seed(request, who, { entryDate: holidays.date, hours: 6 });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(bars(page).first()).toBeVisible();
  await expect.poll(() => holidays.requests.some((p) => /\/PublicHolidays\/2026\/NL$/.test(p))).toBe(true);
  await expect(holidayMark(page).first()).toBeAttached();
});

// case: CGNZ95-C-0013@v1
test("[CGNZ95-C-0013] holidays service unreachable leaves chart without marks", async ({
  page,
  request,
}) => {
  holidays.mode = "error";
  const who = newUser(["Reader"], "NL");
  const t = tag();
  await seed(request, who, { entryDate: holidays.date, hours: 6, note: `n${t}` });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(bars(page).first()).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: `n${t}` })).toBeVisible();
  await expect.poll(() => holidays.requests.length).toBeGreaterThan(0);
  await expect(holidayMark(page)).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

// case: CGNZ95-C-0014@v1
test("[CGNZ95-C-0014] admin switches table to everyone's entries", async ({ page, request }) => {
  const admin = newUser(["Admin"]);
  const other = newUser(["Reader"]);
  const t = tag();
  await seed(request, admin, { entryDate: "2026-12-15", hours: 2, note: `own${t}` });
  await seed(request, other, { entryDate: "2026-12-16", hours: 3, note: `oth${t}` });
  await openSignedIn(page, admin);
  await openReview(page);
  await expect(page.getByRole("row").filter({ hasText: `own${t}` })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: `oth${t}` })).toHaveCount(0);
  await everyone(page).first().click();
  await expect(page.getByRole("row").filter({ hasText: `oth${t}` })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: `own${t}` })).toBeVisible();
});

// case: CGNZ95-C-0015@v1
test("[CGNZ95-C-0015] reader is not offered everyone's entries", async ({ page, request }) => {
  const who = newUser(["Reader"]);
  const t = tag();
  await seed(request, who, { entryDate: "2026-03-16", hours: 2, note: `r${t}` });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(page.getByRole("row").filter({ hasText: `r${t}` })).toBeVisible();
  await expect(everyone(page)).toHaveCount(0);
  await expect(page.getByText("Everyone's entries")).toHaveCount(0);
});

// case: CGNZ95-C-0016@v1
test("[CGNZ95-C-0016] server refuses a reader's request for all entries", async ({ request }) => {
  const other = newUser(["Reader"]);
  const reader = newUser(["Reader"]);
  const t = tag();
  await seed(request, other, { entryDate: "2026-03-17", hours: 2, note: `x${t}` });
  const res = await request.get("/api/entries?scope=all", { headers: auth(reader) });
  expect(res.status()).toBe(403);
  expect(await res.text()).not.toContain(`x${t}`);
});

// case: CGNZ95-C-0017@v1
test("[CGNZ95-C-0017] server returns all entries to an admin", async ({ request }) => {
  const admin = newUser(["Admin"]);
  const a = newUser(["Reader"]);
  const b = newUser(["Reader"]);
  await seed(request, a, { entryDate: "2026-03-18", hours: 2 });
  await seed(request, b, { entryDate: "2026-03-19", hours: 3 });
  const { res, rows } = await listEntries(request, admin, "&scope=all");
  expect(res.status()).toBe(200);
  const users = rows.map((r) => r.userId);
  expect(users).toContain(a.sub);
  expect(users).toContain(b.sub);
});

// case: CGNZ95-C-0018@v1
test("[CGNZ95-C-0018] admin locks the week containing a date via stored procedure", async ({
  request,
}) => {
  const admin = newUser(["Admin"]);
  const who = newUser(["Reader"]);
  // Wednesday 2025-03-05: the week is Monday 2025-03-03 to Sunday 2025-03-09.
  const lock = await lockWeek(request, admin, "2025-03-05");
  expect(lock.ok(), `lock: ${lock.status()}`).toBe(true);
  for (const d of ["2025-03-03", "2025-03-05", "2025-03-09"]) {
    expect((await addEntry(request, who, { entryDate: d, hours: 1 })).status()).toBe(409);
  }
  for (const d of ["2025-03-02", "2025-03-10"]) {
    expect((await addEntry(request, who, { entryDate: d, hours: 1 })).ok()).toBe(true);
  }
});

// case: CGNZ95-C-0019@v1
test("[CGNZ95-C-0019] reader cannot lock a week", async ({ request }) => {
  const reader = newUser(["Reader"]);
  const res = await lockWeek(request, reader, "2025-08-06");
  expect(res.status()).toBe(403);
  const added = await addEntry(request, reader, { entryDate: "2025-08-06", hours: 1 });
  expect(added.ok(), `entry after refused lock: ${added.status()}`).toBe(true);
});

// case: CGNZ95-C-0020@v1
test("[CGNZ95-C-0020] adding an entry in a locked week is rejected", async ({ request }) => {
  const admin = newUser(["Admin"]);
  const who = newUser(["Reader"]);
  const t = tag();
  expect((await lockWeek(request, admin, "2025-06-04")).ok()).toBe(true);
  const res = await addEntry(request, who, { entryDate: "2025-06-04", hours: 2, note: `lk${t}` });
  expect(res.status()).toBe(409);
  expect(await res.text()).toMatch(/lock/i);
  const { rows } = await listEntries(request, who);
  expect(rows.filter((r) => r.note === `lk${t}`)).toHaveLength(0);
});

// case: CGNZ95-C-0021@v1
test("[CGNZ95-C-0021] changing an entry in a locked week is rejected", async ({ request }) => {
  const admin = newUser(["Admin"]);
  const who = newUser(["Reader"]);
  const created = await seed(request, who, { entryDate: "2025-07-09", hours: 2 });
  expect((await lockWeek(request, admin, "2025-07-09")).ok()).toBe(true);
  const res = await request.put(`/api/entries/${String(created.id)}`, {
    headers: auth(who),
    data: { entryDate: "2025-07-09", hours: 6, note: "acceptance" },
  });
  expect(res.status()).toBe(409);
  expect(await res.text()).toMatch(/lock/i);
  const { rows } = await listEntries(request, who);
  expect(rows.map((r) => Number(r.hours))).toEqual([2]);
});

// case: CGNZ95-C-0022@v1
test("[CGNZ95-C-0022] country claim in token is used for holiday lookup", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"], "NL");
  await seed(request, who, { entryDate: "2026-03-23", hours: 2 });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(bars(page).first()).toBeVisible();
  await expect.poll(() => holidays.requests.length).toBeGreaterThan(0);
  expect(holidays.requests.every((p) => p.endsWith("/NL"))).toBe(true);
});

// case: CGNZ95-C-0023@v1
test("[CGNZ95-C-0023] missing country claim falls back to the configured default", async ({
  page,
  request,
}) => {
  const who = newUser(["Reader"]);
  await seed(request, who, { entryDate: "2026-03-24", hours: 2 });
  await openSignedIn(page, who);
  await openReview(page);
  await expect(bars(page).first()).toBeVisible();
  await expect.poll(() => holidays.requests.length).toBeGreaterThan(0);
  expect(holidays.requests.every((p) => p.endsWith("/US"))).toBe(true);
});
