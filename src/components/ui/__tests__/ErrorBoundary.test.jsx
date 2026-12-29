import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ErrorBoundary, TabErrorFallback } from "@/components/ui/ErrorBoundary";

function Boom() {
  throw new Error("tab exploded");
}

describe("ErrorBoundary (dashboard tab containment)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("swaps a crashing tab for the compact fallback instead of unmounting the page", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <div>
        <nav aria-label="Dashboard">tab bar</nav>
        <ErrorBoundary fallback={<TabErrorFallback />}>
          <Boom />
        </ErrorBoundary>
      </div>
    );
    expect(screen.getByRole("alert")).toHaveTextContent("This section couldn't load.");
    // the navigation that lives next to the tab is still mounted
    expect(screen.getByRole("navigation", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("retries the boundary state on reset", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldThrow = true;
    function Maybe() {
      if (shouldThrow) throw new Error("still broken");
      return <p>recovered</p>;
    }
    const { rerender } = render(
      <ErrorBoundary>
        <Maybe />
      </ErrorBoundary>
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    rerender(
      <ErrorBoundary>
        <Maybe />
      </ErrorBoundary>
    );
    expect(screen.getByText("recovered")).toBeInTheDocument();
  });
});
