/**
 * Routes notification taps to the request screen.
 *
 * FCM data messages carry `type`, `offerId` and `jobId`. Newer backend builds
 * also include a ready `deepLink`. Old and new payloads must both work, and a
 * tap can arrive as:
 *   - `pushNotificationActionPerformed` (app running / in background)
 *   - `appUrlOpen` or `App.getLaunchUrl()` (native MainActivity rewrites the
 *     notification intent to clutchd://open?...)
 */

export const PUSH_ACTION_EVENT = "clutchd:push-action";
export const FOCUS_OFFER_EVENT = "clutchd:focus-offer";
export const PENDING_FOCUS_KEY = "clutchd-pending-offer";

const PARTNER_ROLES = new Set(["mechanic", "garage"]);

function isSafeAppPath(value) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//");
}

/** Pull the offer id out of a route so the queue can highlight it. */
export function extractOfferId(route) {
  if (!route) return null;
  try {
    return new URL(route, "https://clutchd.local").searchParams.get("offerId");
  } catch {
    return null;
  }
}

/**
 * Build an in-app route from an FCM data payload.
 * @param {Object} data  notification data payload
 * @param {string} [role] signed-in user role
 * @returns {string|null}
 */
export function resolveNotificationRoute(data, role) {
  if (!data || typeof data !== "object") return null;

  const direct = data.deepLink || data.deep_link || data.link;
  if (isSafeAppPath(direct)) return direct;

  if (typeof direct === "string" && direct.startsWith("clutchd://")) {
    return routeFromAppUrl(direct, role);
  }

  const type = String(data.type || "").toLowerCase();
  const offerId = data.offerId || data.offer_id;
  const jobId = data.jobId || data.job_id;
  const safeRole = PARTNER_ROLES.has(role) ? role : null;
  const isOffer = Boolean(offerId) || type.includes("offer") || type.includes("new_job");

  if (isOffer) {
    const dest = safeRole || "mechanic";
    const query = offerId ? `?offerId=${encodeURIComponent(String(offerId))}` : "";
    return `/dashboard/${dest}${query}`;
  }

  if (jobId) {
    const dest = safeRole || (role && PARTNER_ROLES.has(role) ? role : "customer");
    return `/dashboard/${dest}?jobId=${encodeURIComponent(String(jobId))}`;
  }

  return null;
}

/**
 * Parse a native deep link written by MainActivity: clutchd://open?...
 * @param {string} url
 * @param {string} [role]
 * @returns {string|null}
 */
export function routeFromAppUrl(url, role) {
  if (typeof url !== "string") return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "clutchd:") return null;

  const path = parsed.searchParams.get("path");
  if (isSafeAppPath(path)) return path;

  return resolveNotificationRoute(
    {
      offerId: parsed.searchParams.get("offerId"),
      jobId: parsed.searchParams.get("jobId"),
      type: parsed.searchParams.get("type"),
    },
    role,
  );
}
