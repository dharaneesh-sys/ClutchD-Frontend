// Wave-1 Task 3 (nav shell) — RED-first a11y + glass contract tests for overlays.
// DESIGN.md: D9.4 (focus-trap/restore/portal/ESC/back-stack identical), D5
// (glass-lux 2-variant), D4 (dialogs rounded-2xl, C1), D15.4.6 (M3 dialog:
// 32% scrim, modal-in/backdrop-in), D7 (info/pending roles, no text-warning).
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";

// jsdom ships no PointerEvent; MouseEvent carries the client coordinates the
// drag math needs and the component only requires pointerId when present.
if (typeof window.PointerEvent === "undefined") {
  window.PointerEvent = window.MouseEvent;
}

import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

beforeEach(() => {
  window.__backEscapeStack = [];
  document.documentElement.setAttribute("data-theme", "light");
  document.body.innerHTML = "";
});

function dialogPanel() {
  return screen.getByRole("dialog");
}

describe.each(["light", "dark"])("Modal a11y in %s theme (D9.4)", (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute("data-theme", theme);
  });

  it("portals the dialog with aria-modal + labelled title", () => {
    render(
      <Modal isOpen onClose={() => {}} title="Hello">
        <button>Action</button>
      </Modal>,
    );
    const panel = dialogPanel();
    expect(panel).toHaveAttribute("aria-modal", "true");
    expect(panel).toHaveAttribute(
      "aria-labelledby",
      expect.stringMatching(/modal-title-/),
    );
    expect(document.body.contains(panel)).toBe(true);
  });

  it("uses an opaque flat panel, bottom sheet on mobile, and the token scrim (DESIGN.md §0)", () => {
    render(
      <Modal isOpen onClose={() => {}} title="Hello">
        body
      </Modal>,
    );
    const panel = dialogPanel();
    expect(panel.className).toMatch(/bg-\[var\(--surface-card\)\]/);
    expect(panel.className).toMatch(/rounded-t-2xl/);
    expect(panel.className).toMatch(/sm:rounded-2xl/);
    expect(panel.className).not.toMatch(/glass-lux|backdrop-blur|dark:/);
    const scrim = screen.getByTestId("modal-scrim");
    expect(scrim.className).toMatch(/var\(--glass-overlay-scrim\)/);
  });

  it("closes on Escape and on backdrop click", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(document.querySelector('[aria-hidden="true"]'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("traps Tab focus and restores focus on close", async () => {
    const onClose = vi.fn();
    const outside = document.createElement("button");
    outside.textContent = "Outside";
    document.body.appendChild(outside);
    outside.focus();
    const { rerender } = render(
      <Modal isOpen onClose={onClose} title="Hello">
        <button>First</button>
        <button>Second</button>
      </Modal>,
    );
    const panel = dialogPanel();
    const focusables = panel.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    const firstFocusable = focusables[0];
    const lastFocusable = focusables[focusables.length - 1];
    await waitFor(() => expect(document.activeElement).toBe(firstFocusable));
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastFocusable);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(firstFocusable);
    rerender(
      <Modal isOpen={false} onClose={onClose} title="Hello">
        <button>First</button>
        <button>Second</button>
      </Modal>,
    );
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it("joins the hardware-back stack and pops on unmount", () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    expect(window.__backEscapeStack).toHaveLength(1);
    expect(window.__backEscapeStack[0].close).toBe(onClose);
    unmount();
    expect(window.__backEscapeStack).toHaveLength(0);
  });

  it("renders nothing when closed", () => {
    render(
      <Modal isOpen={false} onClose={() => {}} title="Hello">
        body
      </Modal>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("drag-to-dismiss bottom sheet", () => {
  afterEach(() => {
    delete window.matchMedia;
  });

  function dragBy(dy, pointerId = 1) {
    const handle = screen.getByTestId("sheet-drag-handle");
    fireEvent.pointerDown(handle, { pointerId, button: 0, clientX: 0, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId, clientX: 0, clientY: 100 + dy });
    fireEvent.pointerUp(window, { pointerId, clientX: 0, clientY: 100 + dy });
  }

  it("tracks the pull while dragging, then springs back on a short drag", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );

    const handle = screen.getByTestId("sheet-drag-handle");
    fireEvent.pointerDown(handle, { pointerId: 2, button: 0, clientX: 0, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 2, clientX: 0, clientY: 180 });
    const panel = screen.getByRole("dialog");
    expect(panel.style.transform).toBe("translateY(80px)");
    expect(panel).toHaveAttribute("data-dragging", "true");

    fireEvent.pointerUp(window, { pointerId: 2, clientX: 0, clientY: 180 });
    expect(panel.style.transform).toBe("translateY(0px)");
    expect(panel).toHaveAttribute("data-dragging", "false");
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("dismisses when pulled past the threshold", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    dragBy(160);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores upward pulls", () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    dragBy(-200);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("never drags the centered dialog on desktop widths", () => {
    window.matchMedia = () => ({
      matches: true,
      media: "(min-width: 640px)",
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    });
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    dragBy(300);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog").style.transform).toBe("translateY(0px)");
  });
});

describe("sheet exit animation", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("springs out, stays mounted through the exit, then unmounts", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("data-closing", "false");

    rerender(
      <Modal isOpen={false} onClose={onClose} title="Hello">
        body
      </Modal>,
    );

    // Closing sheets leave the a11y tree immediately (aria-hidden).
    const closing = screen.getByRole("dialog", { hidden: true });
    expect(closing).toHaveAttribute("data-closing", "true");
    expect(closing.style.transform).toBe("translateY(100%)");
    expect(screen.getByTestId("modal-scrim")).toHaveAttribute("data-closing", "true");

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("reopening during the exit cancels the unmount", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );

    rerender(
      <Modal isOpen={false} onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    expect(screen.getByRole("dialog", { hidden: true })).toHaveAttribute("data-closing", "true");

    act(() => {
      vi.advanceTimersByTime(100);
    });
    rerender(
      <Modal isOpen onClose={onClose} title="Hello">
        body
      </Modal>,
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("data-closing", "false");

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("ConfirmModal glass + status roles (D5/D7)", () => {
  it("uses info (not warning) for the non-danger variant", () => {
    render(
      <ConfirmModal
        isOpen
        onClose={() => {}}
        onConfirm={() => {}}
        variant="info"
      />,
    );
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.className).toMatch(/bg-\[var\(--surface-card\)\]/);
    expect(dialog.className).not.toMatch(/glass-lux/);
    expect(dialog.innerHTML).not.toMatch(/text-warning/);
  });

  it("danger confirm uses the danger token and fires onConfirm", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmModal
        isOpen
        onClose={() => {}}
        onConfirm={onConfirm}
        title="Delete it?"
        message="Gone forever."
      />,
    );
    expect(screen.getByText("Delete it?")).toBeInTheDocument();
    const confirm = screen.getByRole("button", { name: "Delete" });
    expect(confirm.className).toMatch(/bg-\[var\(--danger\)\]/);
    expect(confirm.className).not.toMatch(/bg-red-500/);
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
