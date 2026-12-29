"use client";;
import { motion } from "motion/react";
import { useId } from "react";

export function HighlightSegment({
  pathD,
  visible,
  stroke,
  strokeWidth,
  height,
  x,
  width
}) {
  const clipId = useId();
  // The rendered path geometry is passed in as a string; reading a ref during
  // render is impure and broke the compiler rules.
  if (!(visible && pathD)) {
    return null;
  }
  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <motion.rect height={height} width={width} x={x} y={0} />
        </clipPath>
      </defs>
      <motion.path
        animate={{ opacity: 1 }}
        clipPath={`url(#${clipId})`}
        d={pathD}
        exit={{ opacity: 0 }}
        fill="none"
        initial={{ opacity: 0 }}
        stroke={stroke}
        strokeLinecap="round"
        strokeWidth={strokeWidth}
        transition={{ duration: 0.4, ease: "easeInOut" }} />
    </>
  );
}

HighlightSegment.displayName = "HighlightSegment";

export default HighlightSegment;
