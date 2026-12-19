import { expect, test } from "@playwright/test";

for (const path of ["/", "/record", "/review"]) {
  test(`the shell frames ${path} with header, navigation and footer`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "Home" })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
  });
}

test("the navigation leads from a primary area back to the landing page", async ({ page }) => {
  await page.goto("/review");
  await expect(page.getByText("No entries yet — record your first one")).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL(/\/$/);
});
