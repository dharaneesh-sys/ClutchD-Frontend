"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GripHorizontal, MapPin, Maximize2, Minus } from "lucide-react";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { cn } from "@/lib/utils";
import { impactFeedback } from "@/lib/native/feedback";

/*
 * Floating navigation map (bottom-right): a small, draggable window that keeps
 * the live map on screen while the mechanic/customer works in another tab.
 * Drag starts on hold of the title bar (mouse, touch or pen — Pointer Events).
 * During the drag the window is clamped to the viewport; on release it docks to
 * the nearest left/right side with a spring, like a native floating window.
 * Position and collapsed state are kept in localStorage per role, so the
 * window also comes back where it was after the app is closed and reopened.
 */

const EDGE = 8;
const FALLBACK_SIZE = { width: 280, height: 226 };
const FALLBACK_VIEWPORT = { width: 1024, height: 768 };
const STEP_SMALL = 8;
const STEP_LARGE = 32;
// Mirrors the snap transition below; only affects when the class is removed.
const SNAP_MS = 320;

const storageKey = (role) => `clutchd:nav-window:${role}`;

/** Keep a window fully inside the viewport (8px margin), never off-screen. */
export function clampWindowPosition(position, size = FALLBACK_SIZE, viewport) {
  const vw = viewport?.width ?? viewportWidth();
  const vh = viewport?.height ?? viewportHeight();
  const width = size.width || FALLBACK_SIZE.width;
  const height = size.height || FALLBACK_SIZE.height;
  const maxLeft = Math.max(EDGE, vw - width - EDGE);
  const maxTop = Math.max(EDGE, vh - height - EDGE);
  return {
    left: Math.min(Math.max(EDGE, Math.round(position.left)), maxLeft),
    top: Math.min(Math.max(EDGE, Math.round(position.top)), maxTop),
  };
}

function viewportWidth() {
  return typeof window === "undefined" ? FALLBACK_VIEWPORT.width : window.innerWidth || FALLBACK_VIEWPORT.width;
}

function viewportHeight() {
  return typeof window === "undefined" ? FALLBACK_VIEWPORT.height : window.innerHeight || FALLBACK_VIEWPORT.height;
}

/**
 * Dock to the nearer side of the screen after a drag: the window keeps its
 * vertical position and only its x changes. Snapping uses the window's centre,
 * so a window more than half-way across the screen lands on the right edge and
 * the rest land on the left — the native floating-window convention.
 */
export function snapWindowPosition(position, size = FALLBACK_SIZE, viewport) {
  const clamped = clampWindowPosition(position, size, viewport);
  const vw = viewport?.width ?? viewportWidth();
  const width = size.width || FALLBACK_SIZE.width;
  const maxLeft = Math.max(EDGE, vw - width - EDGE);
  const centre = clamped.left + width / 2;
  return { left: centre < vw / 2 ? EDGE : maxLeft, top: clamped.top };
}

/** Bottom-right parking spot, clear of the tab bar and the chat button. */
export function defaultWindowPosition(size = FALLBACK_SIZE) {
  const vw = viewportWidth();
  const vh = viewportHeight();
  const desktop = vw >= 1024;
  const bottomInset = desktop ? 24 : 160;
  return clampWindowPosition(
    {
      left: vw - (size.width || FALLBACK_SIZE.width) - 12,
      top: vh - (size.height || FALLBACK_SIZE.height) - bottomInset,
    },
    size
  );
}

function readStored(role) {
  try {
    // localStorage survives app restarts; the sessionStorage read migrates
    // positions saved by earlier builds without losing them.
    const raw =
      window.localStorage.getItem(storageKey(role)) ??
      window.sessionStorage.getItem(storageKey(role));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (window.sessionStorage.getItem(storageKey(role))) {
      window.localStorage.setItem(storageKey(role), raw);
      window.sessionStorage.removeItem(storageKey(role));
    }
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeStored(role, value) {
  try {
    window.localStorage.setItem(storageKey(role), JSON.stringify(value));
  } catch {
    /* private mode / storage disabled: floating window still works */
  }
}

/** Session-stored spot (clamped to this viewport) or the bottom-right park. */
function initialPosition(role) {
  const stored = readStored(role);
  if (stored && Number.isFinite(stored.left) && Number.isFinite(stored.top)) {
    return clampWindowPosition(stored, FALLBACK_SIZE);
  }
  return defaultWindowPosition(FALLBACK_SIZE);
}

// Client-only widget (`ssr: false` at the call sites): the first render already
// has a real viewport, so position is lazy state instead of an effect.
export function FloatingMapWindow({ role = "mechanic", children, onExpand }) {
  const roleLabel = role === "customer" ? "Customer" : "Mechanic";
  const boxRef = useRef(null);
  const dragRef = useRef(null);
  const lastPosRef = useRef(null);
  const [pos, setPos] = useState(() => initialPosition(role));
  const [dragging, setDragging] = useState(false);
  const [snapping, setSnapping] = useState(false);
  const snapTimerRef = useRef(null);
  const [collapsed, setCollapsed] = useState(() => readStored(role)?.collapsed === true);

  const measure = useCallback(() => {
    const el = boxRef.current;
    if (!el) return FALLBACK_SIZE;
    const rect = el.getBoundingClientRect();
    return {
      width: rect.width || FALLBACK_SIZE.width,
      height: rect.height || FALLBACK_SIZE.height,
    };
  }, []);

  const moveTo = useCallback((next) => {
    lastPosRef.current = next;
    setPos(next);
  }, []);

  // Viewport changes (rotation, resize) must not strand the window off-screen.
  useEffect(() => {
    const onResize = () => {
      const size = measure();
      setPos((current) => {
        const next = clampWindowPosition(current ?? defaultWindowPosition(size), size);
        lastPosRef.current = next;
        return next;
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  const onPointerDown = (event) => {
    // Touch/pen report button 0; only a non-primary mouse button is refused.
    if (event.button !== undefined && event.button !== 0) return;
    // Grabbing mid-snap must stop the transition immediately, not on a timer.
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    snapTimerRef.current = null;
    setSnapping(false);
    const size = measure();
    const origin = clampWindowPosition(pos ?? defaultWindowPosition(size), size);
    moveTo(origin);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: origin.left,
      originTop: origin.top,
      size,
    };
    setDragging(true);
    event.preventDefault?.();
  };

  const dragMove = useCallback(
    (event) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== undefined && event.pointerId !== undefined && drag.pointerId !== event.pointerId) return;
      const next = clampWindowPosition(
        {
          left: drag.originLeft + (event.clientX - drag.startX),
          top: drag.originTop + (event.clientY - drag.startY),
        },
        drag.size
      );
      moveTo(next);
    },
    [moveTo]
  );

  // Pointer capture is lost when the pointer leaves the bar; window listeners
  // keep the drag alive across the whole viewport instead.
  useEffect(() => {
    if (!dragging) return undefined;
    const stop = () => {
      const size = dragRef.current?.size ?? measure();
      dragRef.current = null;
      setDragging(false);

      const snapped = snapWindowPosition(
        lastPosRef.current ?? defaultWindowPosition(size),
        size
      );
      moveTo(snapped);
      writeStored(role, snapped);

      // `snapping` adds the left/top transition only for the release, so the
      // drag itself stays glued to the finger.
      setSnapping(true);
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
      snapTimerRef.current = setTimeout(() => {
        snapTimerRef.current = null;
        setSnapping(false);
      }, SNAP_MS);
    };
    window.addEventListener("pointermove", dragMove);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", dragMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragging, dragMove, measure, moveTo, role]);

  useEffect(() => () => {
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
  }, []);

  const onKeyDown = (event) => {
    const step = event.shiftKey ? STEP_LARGE : STEP_SMALL;
    const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const size = measure();
    const next = clampWindowPosition(
      { left: (pos ?? defaultWindowPosition(size)).left + dx, top: (pos ?? defaultWindowPosition(size)).top + dy },
      size
    );
    moveTo(next);
    writeStored(role, next);
  };

  const toggleCollapsed = () => {
    impactFeedback();
    const next = !collapsed;
    setCollapsed(next);
    writeStored(role, { ...(lastPosRef.current ?? pos ?? {}), collapsed: next });
  };

  if (collapsed) {
    // The pill is narrower than the map, so anchoring it by `left` leaves it
    // floating short of the edge. Anchor to the side the window is docked to.
    const dockedRight = pos.left + FALLBACK_SIZE.width / 2 >= viewportWidth() / 2;
    return (
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label="Restore navigation map"
        style={dockedRight ? { right: EDGE, top: pos.top } : { left: pos.left, top: pos.top }}
        className={cn(
          "fixed z-[750] flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-semibold",
          "glass-overlay text-[var(--foreground)] shadow-[var(--elevation-2)]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        )}
      >
        <MapPin size={16} aria-hidden="true" />
        Navigation
      </button>
    );
  }

  return (
    <div
      ref={boxRef}
      role="dialog"
      aria-label={`${roleLabel} navigation map`}
      style={{ left: pos.left, top: pos.top }}
      className={cn(
        "fixed z-[750] w-[280px] max-w-[calc(100vw-16px)] overflow-hidden rounded-2xl",
        "glass-overlay shadow-[var(--elevation-3)]",
        snapping && !dragging && "transition-[left,top] duration-300 ease-[var(--motion-spring)] motion-reduce:transition-none",
        dragging && "select-none"
      )}
    >
      <div className="flex items-center gap-1 border-b border-[var(--glass-overlay-border)] pr-1">
        <button
          type="button"
          onPointerDown={onPointerDown}
          onKeyDown={onKeyDown}
          aria-label="Move navigation window"
          className={cn(
            "flex min-h-[44px] flex-1 cursor-grab touch-none items-center gap-2 px-3 text-left text-sm font-semibold",
            "text-[var(--foreground)] active:cursor-grabbing",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
          )}
        >
          <GripHorizontal size={16} aria-hidden="true" className="text-[var(--text-muted)]" />
          <MapPin size={15} aria-hidden="true" className="text-[var(--primary)]" />
          <span className="truncate">Navigation</span>
        </button>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            aria-label="Open full navigation"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <Maximize2 size={15} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label="Minimize navigation map"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <Minus size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="h-[180px] w-full">
        <ErrorBoundary
          fallback={
            <div className="flex h-full items-center justify-center px-4 text-center text-xs text-[var(--text-muted)]">
              Map unavailable right now. Open full navigation.
            </div>
          }
        >
          {children}
        </ErrorBoundary>
      </div>
    </div>
  );
}
