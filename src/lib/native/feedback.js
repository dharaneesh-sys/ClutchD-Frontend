import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

/**
 * Tactile feedback for the native shell.
 *
 * Capacitor's web implementation is a no-op, but we still guard so the
 * browser build never even allocates the call. Errors are swallowed: a
 * device without a vibrator must not break navigation.
 */

function isNative() {
  return Capacitor.isNativePlatform();
}

/** Destination/tab change — the subtle "selection" tick. */
export function selectionFeedback() {
  if (!isNative()) return;
  Haptics.selectionChanged().catch(() => {});
}

/** Sheet dismissal / minimize — a light impact. */
export function impactFeedback() {
  if (!isNative()) return;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}
