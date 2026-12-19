import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { LandingPage } from "./LandingPage";

describe("LandingPage", () => {
  it("[CGNZ95-C-0001] introduces the product and links to every primary area", () => {
    render(
      <RouterProvider router={createMemoryRouter([{ path: "/", element: <LandingPage /> }])} />,
    );
    expect(screen.getByRole("heading", { level: 1 })).toBeDefined();
    expect(screen.getByRole("link", { name: "Record a time entry" }).getAttribute("href")).toBe(
      "/record",
    );
    expect(screen.getByRole("link", { name: "Review entries" }).getAttribute("href")).toBe(
      "/review",
    );
  });
});
