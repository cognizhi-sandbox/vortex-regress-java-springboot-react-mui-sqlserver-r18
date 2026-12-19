import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { GlobalNavigation } from "./GlobalNavigation";

describe("GlobalNavigation", () => {
  it("[CGNZ95-C-0002] has a link back to the landing page and one per primary area", () => {
    const router = createMemoryRouter([{ path: "*", element: <GlobalNavigation /> }], {
      initialEntries: ["/review"],
    });
    render(<RouterProvider router={router} />);
    const nav = screen.getByRole("navigation");
    expect(nav).toBeDefined();
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Record a time entry" }).getAttribute("href")).toBe(
      "/record",
    );
    const review = screen.getByRole("link", { name: "Review entries" });
    expect(review.getAttribute("aria-current")).toBe("page");
  });
});
