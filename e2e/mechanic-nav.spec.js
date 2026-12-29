// @ts-check
import { test, expect } from "@playwright/test";

// ── Regression: the mechanic navigation bar disappeared on tab change ───────
// The bottom tab bar lives in the mechanic page, alongside the active tab
// panel. When the Earnings tab's chart parsed the weekday label ("Mon") as a
// date, Intl threw `RangeError: Invalid time value`; the error escaped to the
// route boundary and replaced the WHOLE dashboard — tab bar included — so the
// navigation could only come back with a reload.
//
// These tests seed the persisted auth store and mock the API, so no backend is
// needed; like every spec in this folder they run against the app server on
// `baseURL` (npm run dev).
test.use({ viewport: { width: 390, height: 844 } }); // the bar is `lg:hidden`

const MECHANIC = {
  id: "m-e2e-nav",
  role: "mechanic",
  name: "Nav Regression",
  email: "nav.e2e@example.com",
  phone: "+919999000000",
};

const TAB_LABELS = ["Home", "Navigation", "Earnings", "History", "Support"];
const TODAY = new Date().toISOString().slice(0, 10);

/** The tab labels are stable deep-link values (see DashboardTabBar). */
async function seedMechanic(page) {
  // Hides Next.js dev-tools chrome, which can intercept clicks on the bar.
  await page.addInitScript(() => {
    const install = () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal{display:none!important}";
      (document.head || document.documentElement).appendChild(style);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install);
    else install();
  });
  await page.addInitScript((user) => {
    localStorage.setItem(
      "auth-storage",
      JSON.stringify({
        state: { userId: user.id, userRole: user.role, isAuthenticated: true, _hydrated: true, rememberMe: true, user },
        version: 0,
      })
    );
  }, MECHANIC);
}

function mockBackend(page, { earnings, history = [] } = {}) {
  return page.route(/\/api\//, async (route) => {
    const url = route.request().url();
    const send = (body) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

    if (url.includes("/auth/refresh")) return send({ token: "e2e-token", refresh_token: "e2e-refresh" });
    if (url.includes("/health")) return send({ status: "ok" });
    if (url.includes("/providers/earnings")) return send(earnings ?? { earnings: [], total: 0 });
    if (url.includes("/providers/incentives")) return send({ incentives: [], total: 0 });
    if (url.includes("/providers/ledger")) return send({ entries: [], balance: 0 });
    if (url.includes("/providers/onboarding")) return send({ steps: [] });
    if (url.includes("/providers")) return send({ isAvailable: true });
    if (url.includes("/jobs/incoming")) return send({ jobs: [] });
    if (url.includes("/jobs/history")) return send({ jobs: history });
    if (url.includes("/jobs")) return send({ jobs: [] });
    if (url.includes("/kyc")) return send({ status: "approved", documents: [] });
    if (url.includes("/notifications")) return send({ notifications: [] });
    if (url.includes("/users/me")) return send({ user: MECHANIC });
    return send({});
  });
}

/** The route-level ErrorCard that used to replace the dashboard (and its nav). */
const routeError = (page) => page.getByRole("heading", { name: "Something went wrong" });

test("the bottom navigation persists through every mechanic tab", async ({ page }) => {
  await seedMechanic(page);
  await mockBackend(page);
  await page.goto("/dashboard/mechanic?tab=home");

  const nav = page.getByRole("navigation", { name: "Dashboard" });
  await expect(nav).toBeVisible({ timeout: 20000 });
  await expect(nav.getByRole("button")).toHaveCount(TAB_LABELS.length);

  for (const label of TAB_LABELS) {
    const tab = nav.getByRole("button", { name: label, exact: true });
    await tab.click();

    // The bar itself must survive the switch, with the tapped tab marked.
    await expect(nav).toBeVisible();
    await expect(tab).toHaveAttribute("aria-current", "page");
    // A tab that throws would be showing the full-page error instead.
    await expect(routeError(page)).toHaveCount(0);
  }
});

test("the Earnings tab charts the week and leaves the navigation in place", async ({ page }) => {
  await seedMechanic(page);
  await mockBackend(page, {
    earnings: { earnings: [{ name: "Mon", date: TODAY, earnings: 850 }], total: 850 },
  });
  await page.goto("/dashboard/mechanic?tab=home");

  const nav = page.getByRole("navigation", { name: "Dashboard" });
  await expect(nav).toBeVisible({ timeout: 20000 });

  await nav.getByRole("button", { name: "Earnings", exact: true }).click();
  await expect(page.getByTestId("earnings-total")).toHaveText("₹850");
  await expect(nav).toBeVisible();

  // Switching away and back is the reported flow: the navigation must stay.
  await nav.getByRole("button", { name: "History", exact: true }).click();
  await expect(nav).toBeVisible();
  await nav.getByRole("button", { name: "Earnings", exact: true }).click();
  await expect(page.getByTestId("earnings-total")).toHaveText("₹850");
  await expect(nav).toBeVisible();
  await expect(routeError(page)).toHaveCount(0);
});

test("a malformed tab payload cannot take the navigation down with it", async ({ page }) => {
  await seedMechanic(page);
  // An unparseable date used to reach Intl; a non-array `jobs` used to reach
  // deriveStats. Neither may unmount the page that owns the tab bar.
  await mockBackend(page, {
    earnings: { earnings: [{ name: "Mon", date: "not-a-date", earnings: 100 }], total: 100 },
    history: { nope: true },
  });
  await page.goto("/dashboard/mechanic?tab=home");

  const nav = page.getByRole("navigation", { name: "Dashboard" });
  await expect(nav).toBeVisible({ timeout: 20000 });

  for (const label of ["Earnings", "History", "Support", "Home"]) {
    await nav.getByRole("button", { name: label, exact: true }).click();
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("button", { name: label, exact: true })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await expect(routeError(page)).toHaveCount(0);
  }
});
