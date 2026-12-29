import { getToken, deleteToken, onMessage } from "firebase/messaging";
import { PushNotifications } from "@capacitor/push-notifications";
import { getMessagingInstance } from "./firebase.js";
import { isPlatform } from "../utils.js";
import { PUSH_ACTION_EVENT } from "./deepLink.js";

// ── Types ────────────────────────────────────────────────────────────
/**
 * @typedef {import("firebase/messaging").MessagePayload} MessagePayload
 * @typedef {(payload: MessagePayload) => void} PushHandler
 */

// ── Module state ──────────────────────────────────────────────────────
/** @type {Set<PushHandler>} */
const foregroundHandlers = new Set();
let foregroundCleanup = null;

// ── Web helpers ───────────────────────────────────────────────────────

/**
 * Request browser notification permission.
 * @returns {Promise<boolean>} true if granted
 */
async function requestWebPermission() {
  if (typeof Notification === "undefined") return false;

  const result = await Notification.requestPermission();
  return result === "granted";
}

/**
 * Register for push on web via FCM.
 * @returns {Promise<string|null>} FCM token or null
 */
async function registerWeb() {
  const granted = await requestWebPermission();
  if (!granted) return null;

  const messaging = await getMessagingInstance();
  if (!messaging) return null;

  const currentToken = await getToken(messaging, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  });

  if (!currentToken) {
    console.warn("[push] No FCM registration token available");
    return null;
  }

  return currentToken;
}

/**
 * Unregister from push on web.
 * @param {string} token
 */
async function unregisterWeb(token) {
  const messaging = await getMessagingInstance();
  if (!messaging) return;

  try {
    await deleteToken(messaging);
  } catch (err) {
    console.warn("[push] Failed to delete web push token:", err);
  }
}

// ── Capacitor (mobile) helpers ────────────────────────────────────────

/**
 * Register for push on mobile via Capacitor PushNotifications plugin.
 * @returns {Promise<string|null>} push token or null
 */
/**
 * Android 8+ takes sound, vibration and heads-up priority from a channel.
 * MainActivity creates the channel too, but calling this here covers WebView
 * reloads and older native shells. Leaving `sound` unset keeps the default
 * system notification sound.
 */
async function ensureAndroidChannels() {
  if (!isPlatform("capacitor")) return;
  const channels = [
    {
      id: "clutchd_requests",
      name: "Service requests",
      description: "New customer service requests for mechanics and garages",
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
    },
    {
      id: "fcm_fallback_notification_channel",
      name: "Service requests",
      description: "New customer service requests",
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
    },
  ];
  for (const channel of channels) {
    try {
      await PushNotifications.createChannel(channel);
    } catch {
      // Older Android versions do not have channels; safe to ignore.
    }
  }
}

/**
 * Register for push on mobile via Capacitor PushNotifications plugin.
 * @returns {Promise<string|null>} push token or null
 */
async function registerCapacitor() {
  await ensureAndroidChannels();

  const permResult = await PushNotifications.requestPermissions();
  if (permResult.receive !== "granted") return null;

  return new Promise((resolve) => {
    let settled = false;
    /** @type {any} */ let regHandle = null;
    /** @type {any} */ let errHandle = null;

    const finish = (token) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { regHandle?.remove?.(); } catch { /* ignore */ }
      try { errHandle?.remove?.(); } catch { /* ignore */ }
      resolve(token);
    };

    // Only remove our two registration listeners. removeAllListeners() here
    // also removed the foreground/tap listeners wired in setupPushListeners.
    const timer = setTimeout(() => finish(null), 10_000);

    Promise.all([
      PushNotifications.addListener("registration", (result) => finish(result.value ?? null)),
      PushNotifications.addListener("registrationError", () => finish(null)),
    ]).then(([reg, err]) => {
      regHandle = reg;
      errHandle = err;
      if (settled) finish(null);
    }).catch(() => finish(null));

    PushNotifications.register().catch(() => finish(null));
  });
}

/**
 * Unregister from push on mobile.
 */
async function unregisterCapacitor() {
  try {
    await PushNotifications.unregister();
  } catch (err) {
    console.warn("[push] Failed to unregister Capacitor push:", err);
  }
}

// ── Public API ────────────────────────────────────────────────────────

/**
 * Register the FCM service worker (web only).
 * Called once during `registerForPush` — safe to call multiple times.
 */
async function registerFcmSw() {
  if (typeof navigator === "undefined") return;
  if (!("serviceWorker" in navigator)) return;

  try {
    // Pass Firebase config to the SW via query params so it can
    // initialize without relying on injected globals.
    const params = new URLSearchParams({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "",
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "",
      senderId: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID || "",
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "",
    });
    const swUrl = `/firebase-messaging-sw.js?${params.toString()}`;

    const registration = await navigator.serviceWorker.register(swUrl, {
      scope: "/",
    });
    if (process.env.NODE_ENV === "development") {
      console.log("[push] FCM SW registered:", registration.scope);
    }
  } catch (err) {
    console.warn("[push] FCM SW registration failed:", err);
  }
}

/**
 * Register this device for push notifications.
 *
 * - **Web**: requests browser permission, registers the FCM service worker,
 *   gets an FCM token.
 * - **Mobile (Capacitor)**: requests platform permission, registers via
 *   Capacitor PushNotifications plugin.
 *
 * @returns {Promise<string|null>} FCM / push token, or null if denied/error
 */
export async function registerForPush() {
  try {
    if (isPlatform("capacitor")) {
      return await registerCapacitor();
    }
    // Register the FCM service worker before requesting a token
    await registerFcmSw();
    return await registerWeb();
  } catch (err) {
    console.error("[push] registerForPush failed:", err);
    return null;
  }
}

/**
 * Unregister this device from push notifications.
 *
 * @param {string} [token] — FCM token (web); ignored for Capacitor
 */
export async function unregisterPush(token) {
  try {
    if (isPlatform("capacitor")) {
      await unregisterCapacitor();
    } else if (token) {
      await unregisterWeb(token);
    }
  } catch (err) {
    console.error("[push] unregisterPush failed:", err);
  }
}

/**
 * Register a handler for foreground push messages.
 *
 * On **web** this listens to `onMessage` from Firebase Messaging.
 * On **mobile** it listens to `pushNotificationReceived` from Capacitor.
 *
 * Returns an unsubscribe function.
 *
 * @param {PushHandler} handler
 * @returns {() => void} unsubscribe
 */
export function onPushReceived(handler) {
  foregroundHandlers.add(handler);

  // Wire foreground listener once
  if (!foregroundCleanup && typeof window !== "undefined") {
    if (isPlatform("capacitor")) {
      PushNotifications.addListener(
        "pushNotificationReceived",
        (notification) => {
          for (const h of foregroundHandlers) h(notification);
        },
      );
    } else {
      getMessagingInstance().then((messaging) => {
        if (!messaging) return;
        foregroundCleanup = onMessage(messaging, (payload) => {
          for (const h of foregroundHandlers) h(payload);
        });
      });
    }
  }

  return () => {
    foregroundHandlers.delete(handler);
  };
}

/**
 * Set up all push notification listeners (foreground + background).
 *
 * Call once at app bootstrap.
 *
 * @returns {Promise<() => void>} — a cleanup function to tear down listeners
 */
export async function setupPushListeners() {
  /** @type {any} */ let actionHandle = null;

  if (isPlatform("capacitor")) {
    await ensureAndroidChannels();
    // Taps: hand the payload to PushInit, which resolves the route from
    // deepLink/offerId/jobId and the signed-in role, then navigates in-app.
    actionHandle = await PushNotifications.addListener(
      "pushNotificationActionPerformed",
      (action) => {
        const data = action?.notification?.data || action?.data || {};
        try {
          window.dispatchEvent(new CustomEvent(PUSH_ACTION_EVENT, { detail: data }));
        } catch { /* ignore */ }
      },
    );
  }

  return () => {
    try { actionHandle?.remove?.(); } catch { /* ignore */ }
    if (foregroundCleanup) {
      foregroundCleanup();
      foregroundCleanup = null;
    }
    foregroundHandlers.clear();
  };
}
