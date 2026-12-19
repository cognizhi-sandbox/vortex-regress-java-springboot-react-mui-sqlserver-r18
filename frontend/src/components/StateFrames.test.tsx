import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EmptyFrame } from "./EmptyFrame";
import { ErrorFrame } from "./ErrorFrame";
import { LoadingFrame } from "./LoadingFrame";

function Page({ load }: { load: () => Promise<string[]> }) {
  const q = useQuery({ queryKey: ["items"], queryFn: load });
  if (q.isPending) return <LoadingFrame />;
  if (q.isError)
    return <ErrorFrame message="We couldn't load your entries" onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <EmptyFrame message="No entries yet" />;
  return <p>{q.data.join(",")}</p>;
}

function renderPage(load: () => Promise<string[]>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Page load={load} />
    </QueryClientProvider>,
  );
}

describe("state frames", () => {
  it("[CGNZ95-C-0004] renders the empty frame when the data is empty", async () => {
    renderPage(async () => []);
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeDefined();
    expect(await screen.findByText("No entries yet")).toBeDefined();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("[CGNZ95-C-0004] shows an optional title and action in the empty frame", () => {
    render(<EmptyFrame title="Nothing here" message="Add one" action={<button>Go</button>} />);
    expect(screen.getByText("Nothing here")).toBeDefined();
    expect(screen.getByRole("button", { name: "Go" })).toBeDefined();
  });

  it("[CGNZ95-C-0005] renders the error frame and retries until the data loads", async () => {
    const load = vi
      .fn<() => Promise<string[]>>()
      .mockRejectedValueOnce(new Error("500"))
      .mockResolvedValue(["a note"]);
    renderPage(load);
    expect(await screen.findByRole("alert")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("a note")).toBeDefined();
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
