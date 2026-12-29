"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Loader2 } from "lucide-react";

/**
 * Touch pull-to-refresh for dashboards.
 *
 * Only active at the top of the page (window.scrollY === 0) and only for a
 * vertical, single-finger pull. Touches that start inside a dialog, the map,
 * or a form control are ignored so the sheet drag and map pan keep working.
 * The content itself is not translated (no transform on the dashboard, which
 * would break fixed widgets); a floating spinner is the indicator.
 */
const THRESHOLD = 72;
const MAX_PULL = 120;
const RESISTANCE = 0.5;

export function PullToRefresh({ onRefresh, children, disabled = false }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startRef = useRef(null);
  const pullRef = useRef(0);
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;

  useEffect(() => {
    if (disabled) return undefined;

    const isBlocked = (target) =>
      typeof target?.closest === "function" &&
      target.closest('[role="dialog"], .leaflet-container, input, textarea, select, [data-ptr-ignore]');

    const reset = () => {
      startRef.current = null;
      pullRef.current = 0;
      setPull(0);
    };

    const onStart = (event) => {
      if (
        event.touches.length !== 1 ||
        refreshing ||
        window.scrollY > 0 ||
        isBlocked(event.target)
      ) {
        startRef.current = null;
        return;
      }
      startRef.current = {
        x: event.touches[0].clientX,
        y: event.touches[0].clientY,
      };
    };

    const onMove = (event) => {
      const start = startRef.current;
      if (!start || refreshing) return;
      const touch = event.touches[0];
      const dy = touch.clientY - start.y;
      const dx = touch.clientX - start.x;
      // Horizontal gesture, upward scroll, or the page left the top: stand down.
      if (dy <= 0 || window.scrollY > 0 || Math.abs(dx) > dy) {
        reset();
        return;
      }
      // Nobody is scrolling (we're at the top) — claim the gesture.
      event.preventDefault();
      const next = Math.min(MAX_PULL, dy * RESISTANCE);
      pullRef.current = next;
      setPull(next);
    };

    const onEnd = async () => {
      if (!startRef.current) return;
      startRef.current = null;
      if (pullRef.current < THRESHOLD) {
        reset();
        return;
      }
      setRefreshing(true);
      setPull(THRESHOLD);
      try {
        await refreshRef.current?.();
      } finally {
        setRefreshing(false);
        pullRef.current = 0;
        setPull(0);
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [disabled, refreshing]);

  const visible = refreshing || pull > 0;
  const progress = Math.min(1, pull / THRESHOLD);

  return (
    <>
      <div aria-live="polite" className="sr-only">
        {refreshing ? "Refreshing" : ""}
      </div>
      <div
        data-testid="ptr-indicator"
        aria-hidden={!visible}
        style={{
          opacity: refreshing ? 1 : progress,
          transform: `translate(-50%, ${refreshing ? 0 : Math.max(-48, pull - 64)}px)`,
        }}
        className="pointer-events-none fixed left-1/2 top-[max(4.5rem,calc(env(safe-area-inset-top)+4.5rem))] z-[950] flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-card)] shadow-[var(--elevation-2)] transition-[opacity,transform] duration-150 motion-reduce:transition-none"
      >
        {refreshing ? (
          <Loader2 size={18} aria-hidden="true" className="animate-spin text-[var(--primary)]" />
        ) : (
          <ArrowDown
            size={18}
            aria-hidden="true"
            className="text-[var(--text-muted)] transition-transform duration-150"
            style={{ transform: pull >= THRESHOLD ? "rotate(180deg)" : "none" }}
          />
        )}
      </div>
      {children}
    </>
  );
}
