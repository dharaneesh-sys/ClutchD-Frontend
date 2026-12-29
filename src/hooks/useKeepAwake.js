"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * Keeps the screen awake while `enabled` is true (native only).
 *
 * Used by the mechanic's full navigation tab: turn-by-turn directions are
 * useless if the phone dims and locks mid-drive. Every failure is swallowed —
 * keep-awake is a convenience, never a reason to break navigation.
 */
export function useKeepAwake(enabled) {
  useEffect(() => {
    if (!enabled || !Capacitor.isNativePlatform()) return undefined;

    let active = true;
    let plugin = null;

    (async () => {
      try {
        const { KeepAwake } = await import("@capacitor-community/keep-awake");
        if (!active) return;
        plugin = KeepAwake;
        const { isSupported } = await KeepAwake.isSupported();
        if (!isSupported) return;
        await KeepAwake.keepAwake();
        if (!active) await KeepAwake.allowSleep();
      } catch {
        // Not supported on this device — the screen may dim normally.
      }
    })();

    return () => {
      active = false;
      plugin?.allowSleep().catch(() => {});
    };
  }, [enabled]);
}
