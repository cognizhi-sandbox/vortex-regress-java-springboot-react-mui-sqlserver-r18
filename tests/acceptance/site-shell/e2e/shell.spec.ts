import type { Server } from "node:http";
import { connect } from "node:net";

import { expect, test, type Page } from "@playwright/test";

import { startProvider, stopProvider } from "./oidc-stand-in";

let provider: Server;
/** True while something accepts connections on the port. */
const portInUse = (port: number) =>
  new Promise<boolean>((ok) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => (socket.destroy(), ok(true)));
    socket.once("error", () => ok(false));
  });

test.beforeAll(async () => {
  // The app's issuer is fixed at :9181 and the other capabilities' browser specs bind it in
  // parallel workers: wait until it is free instead of failing on EADDRINUSE.
  test.setTimeout(180_000);
  while (await portInUse(9181)) await new Promise((ok) => setTimeout(ok, 500));
  provider = await startProvider(["Reader"]);
});
test.afterAll(async () => {
  await stopProvider(provider);
});

const AREAS = ["Record a time entry", "Review entries"];

/** Opens the root URL and signs in through the stand-in provider if the app asks for it. */
async function openSignedIn(page: Page) {
  await page.goto("/");
  const signIn = page.getByRole("button", { name: /sign in/i });
  const signOut = page.getByRole("button", { name: /sign out/i });
  await expect(signIn.or(signOut)).toBeVisible();
  if (await signIn.isVisible()) {
    await signIn.click();
    await expect(signOut).toBeVisible();
  }
}

const nav = (page: Page) => page.getByRole("navigation");
const homeLink = (page: Page) =>
  nav(page)
    .getByRole("link", { name: /home|landing/i })
    .first();

async function openArea(page: Page, name: string) {
  await nav(page).getByRole("link", { name }).click();
}

// case: CGNZ95-C-0001@v1
test("[CGNZ95-C-0001] root route shows the landing page with a working link to every primary area", async ({
  page,
}) => {
  await openSignedIn(page);
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading").first()).toBeVisible();
  for (const area of AREAS) {
    const link = main.getByRole("link", { name: area });
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).not.toHaveURL(/\/$/);
    await expect(page.getByRole("main")).toBeVisible();
    await page.goto("/");
  }
});

// case: CGNZ95-C-0002@v1
test("[CGNZ95-C-0002] global navigation with a link to the landing page is on every page", async ({
  page,
}) => {
  await openSignedIn(page);
  await page.goto("/");
  await expect(nav(page)).toBeVisible();
  await expect(homeLink(page)).toBeVisible();
  for (const area of AREAS) {
    await openArea(page, area);
    await expect(nav(page)).toBeVisible();
    await expect(homeLink(page)).toBeVisible();
    await homeLink(page).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("main").getByRole("link", { name: AREAS[0] })).toBeVisible();
  }
});

// case: CGNZ95-C-0003@v1
test("[CGNZ95-C-0003] page content renders inside the shared header, navigation and footer", async ({
  page,
}) => {
  await openSignedIn(page);
  for (const area of [null, ...AREAS]) {
    if (area) await openArea(page, area);
    else await page.goto("/");
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(nav(page)).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
    // The page's content is inside the content area, not inside the header or footer.
    await expect(page.getByRole("banner").getByRole("main")).toHaveCount(0);
    await expect(page.getByRole("contentinfo").getByRole("main")).toHaveCount(0);
  }
});

const ENTRIES_PATH = "/api/entries";

// case: CGNZ95-C-0004@v1
test("[CGNZ95-C-0004] a page with no data renders the shared empty frame", async ({ page }) => {
  await page.route("**/api/entries**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: path.endsWith("daily-totals")
        ? "[]"
        : JSON.stringify({
            content: [],
            items: [],
            entries: [],
            totalElements: 0,
            total: 0,
            page: 0,
            size: 20,
          }),
    });
  });
  await openSignedIn(page);
  await openArea(page, "Review entries");
  const main = page.getByRole("main");
  // One shared empty frame: a single message in the content area, with no data content beside it.
  await expect(main.getByText(/^\s*(no (entries|data|results)\b|nothing to (show|see)\b)/i)).toHaveCount(1);
  await expect(main.getByText(/^\s*(no (entries|data|results)\b|nothing to (show|see)\b)/i)).toBeVisible();
  // No data table or chart content is shown.
  await expect(page.getByRole("grid")).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("row")).toHaveCount(0);
  await expect(main.locator("canvas, svg[class*='MuiCharts'], [class*='MuiChartsSurface'], [class*='MuiBarChart'], [class*='MuiLineChart'], [class*='MuiPieChart']")).toHaveCount(0);
  await expect(main.getByRole("img")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});

// case: CGNZ95-C-0005@v1
test("[CGNZ95-C-0005] a page whose data fails to load renders the shared error frame with retry", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/entries**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("daily-totals")) {
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    }
    if (path !== ENTRIES_PATH) return route.continue();
    calls += 1;
    if (calls === 1) {
      return route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        body: JSON.stringify({ title: "Internal Server Error", status: 500 }),
      });
    }
    const entry = {
      id: 1,
      userId: "acceptance-user",
      entryDate: "2026-01-05",
      hours: 7.5,
      note: "Acceptance note",
    };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        content: [entry],
        items: [entry],
        entries: [entry],
        totalElements: 1,
        total: 1,
        page: 0,
        size: 20,
      }),
    });
  });
  await openSignedIn(page);
  await openArea(page, "Review entries");
  const retry = page.getByRole("button", { name: /retry|try again/i });
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(retry).toBeVisible();
  const before = calls;
  await retry.click();
  await expect.poll(() => calls).toBeGreaterThan(before);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Acceptance note")).toBeVisible();
});
