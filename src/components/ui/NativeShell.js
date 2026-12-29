"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { Keyboard } from "@capacitor/keyboard";

/**
 * Native shell chrome — status bar, splash screen, keyboard.
 *
 * Mounted once in the root layout. On the web every call is skipped, so the
 * same build keeps working in a browser. On Android it:
 *  - paints the status bar in the app background colour and flips the icon
 *    colour with the theme (re-applied whenever `data-theme` changes);
 *  - matches the Android navigation bar to the card surface;
 *  - hides the splash screen once React has hydrated;
 *  - drops the iOS keyboard accessory bar (Android uses the configure-level
 *    `resize: native` so inputs stay above the keyboard).
 */

const LIGHT_CHROME = { status: "#F5F7FB", nav: "#FFFFFF" };
const DARK_CHROME = { status: "#0B1220", nav: "#151C28" };

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

async function syncStatusBar() {
  const isDark = currentTheme() === "dark";
  const chrome = isDark ? DARK_CHROME : LIGHT_CHROME;

  try {
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: chrome.status });
  } catch {
    // Status bar APIs are Android/iOS-only; ignore platform gaps.
  }

  try {
    await StatusBar.setNavigationBarColor({
      color: chrome.nav,
      darkButtons: !isDark,
    });
  } catch {
    // Navigation bar colour is Android-only.
  }
}

export function NativeShell() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    let cancelled = false;

    (async () => {
      try {
        await StatusBar.setOverlaysWebView({ overlay: false });
      } catch {
        // Older Android versions may not support overlay toggling.
      }
      await syncStatusBar();

      if (Capacitor.getPlatform() === "ios") {
        try {
          await Keyboard.setAccessoryBarVisible({ isVisible: false });
        } catch {
          // Accessory bar is iOS-only.
        }
      }

      if (!cancelled) {
        try {
          await SplashScreen.hide({ fadeOutDuration: 180 });
        } catch {
          // The splash may already be hidden by launchAutoHide.
        }
      }
    })();

    const observer = new MutationObserver(syncStatusBar);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  return null;
}
