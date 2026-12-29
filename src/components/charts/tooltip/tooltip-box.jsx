"use client";;
import { motion, useSpring } from "motion/react";
import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { useChartConfig } from "../chart-config-context";
import { chartCssVars } from "../chart-context";
import { usePortalContainer } from "../use-portal-container";

// Coarse first-paint size. The real tooltip is measured in a layout effect
// before paint; keeping the guess at module scope keeps render pure.
const GUESS_TOOLTIP_WIDTH = 180;
const GUESS_TOOLTIP_HEIGHT = 80;

// Inner-only-on-visible so `useSpring` initializes at the cursor's actual x/y
// instead of (0, 0) on first hover.
export function TooltipBox(props) {
  const container = usePortalContainer(props.containerRef);

  if (!container || !props.visible) {
    return null;
  }
  return <TooltipBoxInner {...props} container={container} />;
}

function TooltipBoxInner({
  x,
  y,
  containerWidth,
  containerHeight,
  offset = 16,
  className = "",
  children,
  left: leftOverride,
  top: topOverride,
  flipped: flippedOverride,
  springConfig,
  animate = true,
  entrance = true,
  panelStyle,
  backgroundColor = chartCssVars.tooltipBackground,
  container
}) {
  const { tooltipBoxSpring } = useChartConfig();
  const effectiveSpring = springConfig ?? tooltipBoxSpring;

  const tooltipRef = useRef(null);
  // Measured size is only read inside the layout effect below.
  const tooltipWidthRef = useRef(GUESS_TOOLTIP_WIDTH);
  const tooltipHeightRef = useRef(GUESS_TOOLTIP_HEIGHT);

  // Pure first-paint estimate (the panel fades in, and the layout effect
  // corrects the real position before paint).
  const initialFlip = x + GUESS_TOOLTIP_WIDTH + offset > containerWidth;
  const initialX = (flippedOverride ?? initialFlip)
    ? x - offset - GUESS_TOOLTIP_WIDTH
    : x + offset;
  const initialY = Math.max(
    offset,
    Math.min(y - GUESS_TOOLTIP_HEIGHT / 2, containerHeight - GUESS_TOOLTIP_HEIGHT - offset)
  );

  const animatedLeft = useSpring(leftOverride ?? initialX, effectiveSpring);
  const animatedTop = useSpring(topOverride ?? initialY, effectiveSpring);

  useLayoutEffect(() => {
    const el = tooltipRef.current;
    if (!el) {
      return;
    }
    const w = el.offsetWidth || GUESS_TOOLTIP_WIDTH;
    const h = el.offsetHeight || GUESS_TOOLTIP_HEIGHT;
    tooltipWidthRef.current = w;
    tooltipHeightRef.current = h;
    const flip = x + w + offset > containerWidth;
    const tx = flip ? x - offset - w : x + offset;
    const ty = Math.max(offset, Math.min(y - h / 2, containerHeight - h - offset));
    if (!animate) {
      // Static mode: position the node directly, before paint.
      el.style.left = `${tx}px`;
      el.style.top = `${ty}px`;
      return;
    }
    if (leftOverride === undefined) {
      animatedLeft.set(tx);
    }
    if (topOverride === undefined) {
      animatedTop.set(ty);
    }
  }, [
    x,
    y,
    containerWidth,
    containerHeight,
    offset,
    leftOverride,
    topOverride,
    animate,
    animatedLeft,
    animatedTop,
  ]);

  const finalLeft = animate ? (leftOverride ?? animatedLeft) : (leftOverride ?? initialX);
  const finalTop = animate ? (topOverride ?? animatedTop) : (topOverride ?? initialY);
  const isFlipped = flippedOverride ?? initialFlip;
  const transformOrigin = isFlipped ? "right top" : "left top";

  const panelClassName = cn(
    "min-w-[140px] overflow-hidden rounded-lg text-chart-tooltip-foreground shadow-lg",
    panelStyle?.backgroundColor === undefined &&
      backgroundColor === chartCssVars.tooltipBackground &&
      "bg-chart-tooltip-background",
    panelStyle?.backdropFilter === undefined && "backdrop-blur-md"
  );
  const panelStyleResolved = {
    transformOrigin,
    ...(panelStyle?.backgroundColor === undefined && {
      backgroundColor,
    }),
    ...panelStyle,
  };

  if (!entrance) {
    return createPortal(<div
      className={cn("pointer-events-none absolute z-50", className)}
      ref={tooltipRef}
      style={{ left: finalLeft, top: finalTop }}>
      <div className={panelClassName} style={panelStyleResolved}>
        {children}
      </div>
    </div>, container);
  }

  return createPortal(<motion.div
    animate={{ opacity: 1 }}
    className={cn("pointer-events-none absolute z-50", className)}
    exit={{ opacity: 0 }}
    initial={{ opacity: 0 }}
    ref={tooltipRef}
    style={{ left: finalLeft, top: finalTop }}
    transition={{ duration: 0.1 }}>
    <motion.div
      animate={{ scale: 1, opacity: 1, x: 0 }}
      className={panelClassName}
      initial={{ scale: 0.85, opacity: 0, x: isFlipped ? 20 : -20 }}
      key={isFlipped ? "flipped" : "default"}
      style={panelStyleResolved}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}>
      {children}
    </motion.div>
  </motion.div>, container);
}

TooltipBox.displayName = "TooltipBox";

export default TooltipBox;
