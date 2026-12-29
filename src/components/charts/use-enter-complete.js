"use client";;
import { useSyncExternalStore } from "react";

/**
 * Returns true once a mount-progress MotionValue reaches 1.
 * Use to swap animated MotionValue-driven props for static values after
 * enter completes — drops per-frame subscriptions during pan/hover.
 */
export function useEnterComplete(mountProgress) {
  // Subscribe to the MotionValue instead of mirroring it in state inside an
  // effect — React's external-store primitive is exactly this shape.
  return useSyncExternalStore(
    (onChange) => mountProgress.on("change", onChange),
    () => mountProgress.get() >= 1,
    () => false
  );
}
