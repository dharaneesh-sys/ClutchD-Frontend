/**
 * Shared selected-vehicle state for the parts store.
 *
 * The vehicle picker and every storefront surface (home, categories, search,
 * product) must agree on the same selection, so it lives in localStorage and
 * is broadcast with a window event instead of duplicated component state.
 */

export const VEHICLE_STORAGE_KEY = "clutchd-selected-vehicle";
export const VEHICLE_CHANGE_EVENT = "clutchd:vehicle-change";

/** Read the saved vehicle, tolerating missing/corrupt storage. */
export function readSelectedVehicle(key = VEHICLE_STORAGE_KEY) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.make) return parsed;
    return null;
  } catch {
    return null;
  }
}

/** Persist a vehicle and notify every mounted storefront surface. */
export function writeSelectedVehicle(vehicle, key = VEHICLE_STORAGE_KEY) {
  if (typeof window === "undefined") return;
  try {
    if (vehicle) window.localStorage.setItem(key, JSON.stringify(vehicle));
    else window.localStorage.removeItem(key);
  } catch {
    // Storage full/unavailable — the in-memory UI still updates.
  }
  try {
    window.dispatchEvent(
      new CustomEvent(VEHICLE_CHANGE_EVENT, { detail: vehicle || null }),
    );
  } catch {
    // CustomEvent unavailable (very old WebView) — storage is still updated.
  }
}

export function clearSelectedVehicle(key = VEHICLE_STORAGE_KEY) {
  writeSelectedVehicle(null, key);
}

// ── useSyncExternalStore support ─────────────────────────────────────────
// getSnapshot must return a stable reference between changes, otherwise
// React re-renders forever. Cache the parsed object against the raw string.
let cachedRaw = null;
let cachedVehicle = null;

export function getSelectedVehicleSnapshot(key = VEHICLE_STORAGE_KEY) {
  if (typeof window === "undefined") return null;
  let raw = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedVehicle;
  cachedRaw = raw;
  if (!raw) {
    cachedVehicle = null;
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    cachedVehicle = parsed && typeof parsed === "object" && parsed.make ? parsed : null;
  } catch {
    cachedVehicle = null;
  }
  return cachedVehicle;
}

export function subscribeVehicle(callback) {
  if (typeof window === "undefined") return () => {};
  const onChange = () => callback();
  window.addEventListener(VEHICLE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(VEHICLE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Human label: "Hyundai Creta · 2022". */
export function vehicleLabel(vehicle) {
  if (!vehicle) return "";
  const make = vehicle.makeLabel || vehicle.make || "";
  const model = vehicle.modelLabel || vehicle.model || "";
  const year = vehicle.year || "";
  return [make, model].filter(Boolean).join(" ") + (year ? ` · ${year}` : "");
}
