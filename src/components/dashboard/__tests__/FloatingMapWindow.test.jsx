import "@testing-library/jest-dom/vitest";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { FloatingMapWindow, clampWindowPosition, snapWindowPosition } from "../FloatingMapWindow.js";

const VW = 390;
const VH = 844;
const W = 280;
const H = 226;
const EDGE = 8;

// jsdom ships no PointerEvent; MouseEvent carries the client coordinates the
// drag math needs and the component only requires pointerId when it is present.
if (typeof window.PointerEvent === "undefined") {
  window.PointerEvent = window.MouseEvent;
}

function setViewport(width, height) {
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: width });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: height });
}

beforeEach(() => {
  setViewport(VW, VH);
  window.sessionStorage.clear();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const dialog = () => screen.getByRole("dialog", { name: /navigation map/i });
const handle = () => screen.getByRole("button", { name: "Move navigation window" });
const left = () => parseInt(dialog().style.left, 10);
const top = () => parseInt(dialog().style.top, 10);

function drag(fromX, fromY, toX, toY, pointerId = 1) {
  fireEvent.pointerDown(handle(), { pointerId, button: 0, clientX: fromX, clientY: fromY });
  fireEvent.pointerMove(window, { pointerId, clientX: toX, clientY: toY });
  fireEvent.pointerUp(window, { pointerId, clientX: toX, clientY: toY });
}

describe("FloatingMapWindow", () => {
  it("parks bottom-right above the tab bar and renders the map it is given", () => {
    render(
      <FloatingMapWindow role="mechanic">
        <div data-testid="map" />
      </FloatingMapWindow>
    );

    const win = dialog();
    expect(win).toHaveAccessibleName("Mechanic navigation map");
    expect(screen.getByTestId("map")).toBeInTheDocument();
    expect(left()).toBe(VW - W - 12);
    expect(top()).toBe(VH - H - 160);
    expect(screen.getByRole("button", { name: "Minimize navigation map" })).toBeInTheDocument();
  });

  it("follows the finger while dragging, before it snaps", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    const startLeft = left();
    const startTop = top();

    fireEvent.pointerDown(handle(), { pointerId: 1, button: 0, clientX: 200, clientY: 200 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 160, clientY: 170 });
    expect(left()).toBe(startLeft - 40);
    expect(top()).toBe(startTop - 30);
  });

  it("docks to the left edge when released on the left half", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    const startTop = top();

    drag(200, 200, 20, 170);

    expect(left()).toBe(EDGE);
    expect(top()).toBe(startTop - 30);
    expect(dialog().className).toMatch(/transition-\[left,top\]/);
    expect(JSON.parse(window.localStorage.getItem("clutchd:nav-window:mechanic")).left).toBe(EDGE);
  });

  it("docks to the right edge when released on the right half", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);

    drag(200, 200, 20, 200);
    expect(left()).toBe(EDGE);

    // From the left edge, a release past the midpoint re-docks right.
    drag(20, 200, 240, 200);
    expect(left()).toBe(VW - W - EDGE);
    expect(JSON.parse(window.localStorage.getItem("clutchd:nav-window:mechanic")).left).toBe(VW - W - EDGE);
  });

  it("ignores right-click drags", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    const startLeft = left();

    fireEvent.pointerDown(handle(), { pointerId: 1, button: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 200, clientY: 200 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 200, clientY: 200 });

    expect(left()).toBe(startLeft);
  });

  it("clamps the window inside the viewport when dragged to every extreme", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);

    drag(200, 400, -5000, -5000);
    expect(left()).toBe(EDGE);
    expect(top()).toBe(EDGE);

    drag(200, 400, 5000, 5000);
    expect(left()).toBe(VW - W - EDGE);
    expect(top()).toBe(VH - H - EDGE);
  });

  it("moves with the keyboard from the drag handle (a11y alternative)", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    const startLeft = left();
    const startTop = top();

    fireEvent.keyDown(handle(), { key: "ArrowLeft" });
    fireEvent.keyDown(handle(), { key: "ArrowDown" });
    expect(left()).toBe(startLeft - 8);
    expect(top()).toBe(startTop + 8);

    fireEvent.keyDown(handle(), { key: "ArrowRight", shiftKey: true });
    expect(left()).toBe(Math.min(startLeft - 8 + 32, VW - W - EDGE));
  });

  it("anchors the minimized pill to the side the window is docked to", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);

    drag(200, 200, 20, 200);
    fireEvent.click(screen.getByRole("button", { name: "Minimize navigation map" }));
    let pill = screen.getByRole("button", { name: "Restore navigation map" });
    expect(parseInt(pill.style.left, 10)).toBe(EDGE);
    expect(pill.style.right).toBe("");

    fireEvent.click(pill);
    drag(20, 200, 360, 200);
    fireEvent.click(screen.getByRole("button", { name: "Minimize navigation map" }));
    pill = screen.getByRole("button", { name: "Restore navigation map" });
    expect(pill.style.right).toBe(`${EDGE}px`);
    expect(pill.style.left).toBe("");
  });

  it("migrates a position saved in sessionStorage by an older build", () => {
    window.sessionStorage.setItem("clutchd:nav-window:mechanic", JSON.stringify({ left: 8, top: 120 }));

    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);

    expect(left()).toBe(EDGE);
    expect(top()).toBe(120);
    expect(window.localStorage.getItem("clutchd:nav-window:mechanic")).toContain('"left":8');
    expect(window.sessionStorage.getItem("clutchd:nav-window:mechanic")).toBeNull();
  });

  it("minimizes to a pill and restores from it", () => {
    render(<FloatingMapWindow role="mechanic"><div data-testid="map" /></FloatingMapWindow>);

    fireEvent.click(screen.getByRole("button", { name: "Minimize navigation map" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByTestId("map")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Restore navigation map" }));
    expect(dialog()).toBeInTheDocument();
    expect(screen.getByTestId("map")).toBeInTheDocument();
  });

  it("keeps its position and collapsed state across tab remounts", () => {
    const first = render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    drag(100, 100, 160, 150);
    const movedLeft = left();
    const movedTop = top();
    expect(movedLeft).toBeGreaterThan(0);
    first.unmount();

    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    expect(left()).toBe(movedLeft);
    expect(top()).toBe(movedTop);

    fireEvent.click(screen.getByRole("button", { name: "Minimize navigation map" }));
    screen.getByRole("button", { name: "Restore navigation map" });
    cleanup();

    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Restore navigation map" })).toBeInTheDocument();
  });

  it("restores onto the screen after the viewport shrinks", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);
    drag(100, 100, 5000, 5000);

    setViewport(320, 640);
    fireEvent(window, new Event("resize"));

    expect(left()).toBeLessThanOrEqual(320 - W - EDGE);
    expect(top()).toBeLessThanOrEqual(640 - H - EDGE);
    expect(left()).toBeGreaterThanOrEqual(EDGE);
    expect(top()).toBeGreaterThanOrEqual(EDGE);
  });

  it("survives a stress run of rapid drags without ever leaving the viewport", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);

    // Deterministic pseudo-random walk (LCG) — 240 pointer moves in one drag.
    let seed = 42;
    const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    fireEvent.pointerDown(handle(), { pointerId: 7, button: 0, clientX: 200, clientY: 400 });
    for (let i = 0; i < 240; i += 1) {
      fireEvent.pointerMove(window, {
        pointerId: 7,
        clientX: Math.round(rand() * 3000 - 1500),
        clientY: Math.round(rand() * 3000 - 1500),
      });
      expect(left()).toBeGreaterThanOrEqual(EDGE);
      expect(top()).toBeGreaterThanOrEqual(EDGE);
      expect(left()).toBeLessThanOrEqual(VW - W - EDGE);
      expect(top()).toBeLessThanOrEqual(VH - H - EDGE);
    }
    fireEvent.pointerUp(window, { pointerId: 7, clientX: 0, clientY: 0 });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    // 240 moves × 4 assertions is deliberately heavy; 5s is too tight on CI.
  }, 20000);

  it("survives 25 minimize/restore cycles", () => {
    render(<FloatingMapWindow role="mechanic"><div /></FloatingMapWindow>);

    for (let i = 0; i < 25; i += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Minimize navigation map" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Restore navigation map" }));
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
    }
    expect(screen.getAllByRole("button", { name: "Move navigation window" })).toHaveLength(1);
  });
});

describe("snapWindowPosition", () => {
  it("docks to the side the window's centre is nearest", () => {
    expect(snapWindowPosition({ left: 10, top: 120 }, { width: W, height: H }, { width: VW, height: VH }))
      .toEqual({ left: EDGE, top: 120 });
    expect(snapWindowPosition({ left: VW - W - EDGE, top: 120 }, { width: W, height: H }, { width: VW, height: VH }))
      .toEqual({ left: VW - W - EDGE, top: 120 });
    // Just past the midpoint docks right; just short of it docks left.
    const mid = snapWindowPosition({ left: VW / 2 - W / 2 + 1, top: 40 }, { width: W, height: H }, { width: VW, height: VH });
    expect(mid.left).toBe(VW - W - EDGE);
    expect(mid.top).toBe(40);
    const closeLeft = snapWindowPosition({ left: VW / 2 - W / 2 - 1, top: 40 }, { width: W, height: H }, { width: VW, height: VH });
    expect(closeLeft.left).toBe(EDGE);
  });

  it("keeps the window on screen for 500 random drag endpoints", () => {
    let seed = 11;
    const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

    for (let i = 0; i < 500; i += 1) {
      const width = 160 + Math.round(rand() * 320);
      const height = 120 + Math.round(rand() * 260);
      const vw = 240 + Math.round(rand() * 1600);
      const vh = 320 + Math.round(rand() * 1200);
      const result = snapWindowPosition(
        { left: Math.round(rand() * 4000 - 2000), top: Math.round(rand() * 4000 - 2000) },
        { width, height },
        { width: vw, height: vh }
      );
      const maxLeft = Math.max(EDGE, vw - width - EDGE);
      expect(result.left === EDGE || result.left === maxLeft).toBe(true);
      expect(result.top).toBeGreaterThanOrEqual(EDGE);
      expect(result.top).toBeLessThanOrEqual(Math.max(EDGE, vh - height - EDGE));
    }
  });
});

describe("clampWindowPosition (property stress)", () => {
  it("always returns a position fully inside the viewport for 1000 random cases", () => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

    for (let i = 0; i < 1000; i += 1) {
      const width = 160 + Math.round(rand() * 320);
      const height = 120 + Math.round(rand() * 260);
      const vw = 240 + Math.round(rand() * 1600);
      const vh = 320 + Math.round(rand() * 1200);
      const position = {
        left: Math.round(rand() * 4000 - 2000),
        top: Math.round(rand() * 4000 - 2000),
      };

      const result = clampWindowPosition(position, { width, height }, { width: vw, height: vh });

      const maxLeft = Math.max(EDGE, vw - width - EDGE);
      const maxTop = Math.max(EDGE, vh - height - EDGE);
      expect(result.left).toBeGreaterThanOrEqual(EDGE);
      expect(result.top).toBeGreaterThanOrEqual(EDGE);
      expect(result.left).toBeLessThanOrEqual(maxLeft);
      expect(result.top).toBeLessThanOrEqual(maxTop);
    }
  });
});
