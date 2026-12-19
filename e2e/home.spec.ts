import { expect, test } from "@playwright/test";

test("the home page greets the world and shows the first user from the database", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hello, world" })).toBeVisible();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();
});

test("the API reads a user through the frontend's /api", async ({ request }) => {
  const res = await request.get("/api/users/1");
  expect(res.ok()).toBe(true);
  expect(await res.json()).toEqual({ id: 1, name: "Ada Lovelace", email: "ada@example.com" });
});
