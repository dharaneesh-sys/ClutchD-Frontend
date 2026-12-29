"use client";

import { useEffect, useState } from "react";

/**
 * Resolve a portal target after mount.
 *
 * Chart axes/tooltips portal into the chart's container element. Reading
 * `containerRef.current` during render breaks React's render purity rules and
 * forced a `mounted` flag in every consumer. Resolving it in a rAF callback
 * keeps the ref read out of render and returns the element for the next paint.
 */
export function usePortalContainer(containerRef) {
  const [container, setContainer] = useState(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setContainer(containerRef.current ?? null);
    });
    return () => cancelAnimationFrame(frame);
  }, [containerRef]);

  return container;
}
