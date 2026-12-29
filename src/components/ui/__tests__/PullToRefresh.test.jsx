import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PullToRefresh } from "@/components/ui/PullToRefresh";

function setScrollY(value) {
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value });
}

function pull(y, { end = true } = {}) {
  fireEvent.touchStart(window, { touches: [{ clientX: 100, clientY: 50 }] });
  fireEvent.touchMove(window, { touches: [{ clientX: 100, clientY: y }], cancelable: true });
  if (end) fireEvent.touchEnd(window, { touches: [] });
}

beforeEach(() => {
  setScrollY(0);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PullToRefresh", () => {
  it("refreshes only after pulling past the threshold", async () => {
    const onRefresh = vi.fn(() => Promise.resolve());
    render(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);

    pull(120); // 35px of pull — below threshold
    expect(onRefresh).not.toHaveBeenCalled();

    pull(400); // capped at 120px, above threshold
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId("ptr-indicator")).toHaveAttribute("aria-hidden", "true"));
  });

  it("does nothing when the page is scrolled", () => {
    setScrollY(400);
    const onRefresh = vi.fn();
    render(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);
    pull(400);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("ignores pulls that start inside a dialog or the map", () => {
    const onRefresh = vi.fn();
    render(
      <div>
        <div role="dialog"><span data-testid="inside-dialog">sheet</span></div>
        <div className="leaflet-container"><span data-testid="inside-map">map</span></div>
        <PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>
      </div>
    );

    fireEvent.touchStart(screen.getByTestId("inside-dialog"), { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 10, clientY: 400 }], cancelable: true });
    fireEvent.touchEnd(window, { touches: [] });

    fireEvent.touchStart(screen.getByTestId("inside-map"), { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 10, clientY: 400 }], cancelable: true });
    fireEvent.touchEnd(window, { touches: [] });

    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("stands down for horizontal swipes and disabled mode", async () => {
    const onRefresh = vi.fn();
    const { rerender } = render(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);

    fireEvent.touchStart(window, { touches: [{ clientX: 20, clientY: 40 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 300, clientY: 90 }], cancelable: true });
    fireEvent.touchEnd(window, { touches: [] });
    expect(onRefresh).not.toHaveBeenCalled();

    rerender(<PullToRefresh onRefresh={onRefresh} disabled><div>content</div></PullToRefresh>);
    pull(400);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
