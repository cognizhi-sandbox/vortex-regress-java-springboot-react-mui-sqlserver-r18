import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountPage } from "./AccountPage";

vi.mock("../auth/session", () => ({
  useSignIn: () => ({
    enabled: true,
    isLoading: false,
    isSignedIn: true,
    error: null,
    signIn: vi.fn<() => void>(),
    signOut: vi.fn<() => void>(),
  }),
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AccountPage />
    </QueryClientProvider>,
  );
}

describe("AccountPage", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the signed-in user and their roles", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ subject: "u", name: "Ada Lovelace", roles: ["Admin", "Reader"] }),
      ),
    );
    renderPage();
    expect(await screen.findByText("Ada Lovelace")).toBeDefined();
    expect(screen.getByText("Admin")).toBeDefined();
    expect(screen.getByText("Reader")).toBeDefined();
  });

  it("says when the user has no role", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ subject: "u", name: "Ada", roles: [] })),
    );
    renderPage();
    expect(await screen.findByText("No roles")).toBeDefined();
  });

  it("says when the account cannot be read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 401 })),
    );
    renderPage();
    expect(await screen.findByText("Your account could not be read (HTTP 401).")).toBeDefined();
  });
});
