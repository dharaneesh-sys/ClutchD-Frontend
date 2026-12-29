"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import {
  setupPushListeners,
  onPushReceived,
} from "@/lib/push/pushService";
import { handleForegroundPush } from "@/lib/push/pushNotificationHandler";
import {
  FOCUS_OFFER_EVENT,
  PENDING_FOCUS_KEY,
  PUSH_ACTION_EVENT,
  extractOfferId,
  resolveNotificationRoute,
  routeFromAppUrl,
} from "@/lib/push/deepLink";
import { isPlatform } from "@/lib/utils";

/**
 * Initialises push notification listeners and auth-gated registration.
 *
 * Mounted once in the root layout:
 * 1. Bootstraps foreground push listeners (toast notifications + deep-links)
 *    and platform-specific listeners (Capacitor tap actions / native deep links).
 * 2. Reacts to auth state changes — auto-registers for push when the user
 *    transitions from unauthenticated → authenticated.
 * 3. Routes notification taps to the mechanic/garage request queue. Cold-start
 *    taps wait until auth hydration finishes, so the request is not lost.
 */
export function PushInit() {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hydrated = useAuthStore((s) => s._hydrated);
  const userRole = useAuthStore((s) => s.user?.role);
  const pushEnabled = useNotificationStore((s) => s.pushEnabled);
  const registerPushToken = useNotificationStore((s) => s.registerPushToken);
  const prevAuth = useRef(isAuthenticated);
  const [pendingTarget, setPendingTarget] = useState(null);

  // ── Bootstrap push listeners once on mount ──────────────────────────
  useEffect(() => {
    // Register foreground push → toast handler (synchronous)
    const unsubHandler = onPushReceived(handleForegroundPush);

    // Set up platform listeners (e.g. Capacitor notification-tap actions)
    const setupPromise = setupPushListeners();

    // Native tap path 1: Capacitor action (background / warm tap).
    const onPushAction = (event) => {
      if (event.detail) setPendingTarget({ kind: "data", data: event.detail });
    };

    // Native tap path 2: MainActivity rewrites notification intents to
    // clutchd://open?... — App.getLaunchUrl covers cold start, appUrlOpen
    // covers taps while the app is alive.
    let cancelled = false;
    /** @type {any} */ let appUrlHandle = null;

    const handleAppUrl = (url) => {
      if (url) setPendingTarget({ kind: "url", url });
    };

    window.addEventListener(PUSH_ACTION_EVENT, onPushAction);

    (async () => {
      if (!isPlatform("capacitor")) return;
      try {
        const { App } = await import("@capacitor/app");
        const launch = await App.getLaunchUrl();
        if (!cancelled && launch?.url) handleAppUrl(launch.url);
        appUrlHandle = await App.addListener("appUrlOpen", (event) => {
          if (event?.url) handleAppUrl(event.url);
        });
      } catch {
        // Web builds and older shells do not expose the App plugin.
      }
    })();

    return () => {
      cancelled = true;
      unsubHandler();
      window.removeEventListener(PUSH_ACTION_EVENT, onPushAction);
      try { appUrlHandle?.remove?.(); } catch { /* ignore */ }
      // Await the resolved cleanup, then invoke it
      setupPromise.then((cleanup) => cleanup()).catch(() => {});
    };
  }, []);

  // ── Navigate once auth is ready ─────────────────────────────────────
  const openRoute = useCallback(
    (route) => {
      const offerId = extractOfferId(route);
      if (offerId) {
        try {
          window.sessionStorage.setItem(PENDING_FOCUS_KEY, offerId);
        } catch { /* ignore */ }
        // If the mechanic dashboard is already mounted, tell it directly;
        // router.push alone does not remount the page or re-read query params.
        try {
          window.dispatchEvent(
            new CustomEvent(FOCUS_OFFER_EVENT, { detail: { offerId } }),
          );
        } catch { /* ignore */ }
      }
      router.push(route);
    },
    [router],
  );

  useEffect(() => {
    if (!pendingTarget || !hydrated) return;
    if (!isAuthenticated) return; // keep it pending until login completes
    // Resolve only after hydration so a garage user is not sent to the
    // mechanic dashboard (and vice versa).
    const route = pendingTarget.kind === "url"
      ? routeFromAppUrl(pendingTarget.url, userRole)
      : resolveNotificationRoute(pendingTarget.data, userRole);
    setPendingTarget(null);
    if (route) openRoute(route);
  }, [pendingTarget, hydrated, isAuthenticated, userRole, openRoute]);

  // ── Auth-triggered push token registration ──────────────────────────
  useEffect(() => {
    if (isAuthenticated && !prevAuth.current && !pushEnabled) {
      // Defer to break React 19 flushSync cascade on login (error 185)
      const id = setTimeout(() => registerPushToken(), 0);
      prevAuth.current = isAuthenticated;
      return () => clearTimeout(id);
    }
    prevAuth.current = isAuthenticated;
  }, [isAuthenticated, pushEnabled, registerPushToken]);

  // Also register when a logged-in user launches the app with push disabled
  // (e.g. after an OS notification-permission reset). Deferred to avoid
  // cascading store updates during mount.
  useEffect(() => {
    if (!hydrated || !isAuthenticated || pushEnabled) return undefined;
    const id = setTimeout(() => {
      const state = useNotificationStore.getState();
      if (!state.pushEnabled) state.registerPushToken();
    }, 1200);
    return () => clearTimeout(id);
  }, [hydrated, isAuthenticated, pushEnabled]);

  return null;
}
