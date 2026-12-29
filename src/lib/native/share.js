import { Capacitor } from "@capacitor/core";

/**
 * Opens the platform share sheet with plain text.
 *
 * Native uses @capacitor/share (Android chooser); the browser falls back to
 * the Web Share API where available. Returns false when neither exists so the
 * caller can fall back to another action (mail/download).
 */
export async function shareText({ title, text }) {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, dialogTitle: title });
      return true;
    }
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title, text });
      return true;
    }
  } catch {
    // User dismissed the sheet or sharing is unavailable.
  }
  return false;
}
