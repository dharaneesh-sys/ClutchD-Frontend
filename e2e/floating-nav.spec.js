// @ts-check
import { test, expect } from "@playwright/test";

// ── Floating navigation window (mobile app shell) ───────────────────────────
// The live map parks bottom-right, above the tab bar, and can be dragged by
// holding its title bar. It must survive tab switches, keep its position when
// it remounts, and collapse/restore without losing the page around it.
//
// Auth is seeded into the persisted store and the API is mocked, so no backend
// is needed; the app server on `baseURL` must be running (npm run dev).
test.use({ viewport: { width: 390, height: 844 } });

const MECHANIC = {
  id: "m-e2e-float",
  role: "mechanic",
  name: "Float Tester",
  email: "float.e2e@example.com",
  phone: "+919999000000",
};

const CUSTOMER = {
  id: "c-e2e-float",
  role: "customer",
  name: "Float Customer",
  email: "float.customer@example.com",
  phone: "+919888777666",
};

async function seed(page) {
  // Dev-only overlay chalks up clicks; it is not part of the product.
  await page.addInitScript(() => {
    const install = () => {
      const style = document.createElement("style");
      style.textContent = "nextjs-portal{display:none!important}";
      (document.head || document.documentElement).appendChild(style);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install);
    else install();
  });
}

async function seedUser(page, user) {
  await seed(page);
  await page.addInitScript((u) => {
    localStorage.setItem(
      "auth-storage",
      JSON.stringify({
        state: { userId: u.id, userRole: u.role, isAuthenticated: true, _hydrated: true, rememberMe: true, user: u },
        version: 0,
      })
    );
  }, user);
}

async function mockBackend(page) {
  // Tiles are external; block them so the layout check is deterministic.
  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await page.route(/\/api\//, async (route) => {
    const url = route.request().url();
    const send = (body) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

    if (url.includes("/auth/refresh")) return send({ token: "e2e-token", refresh_token: "e2e-refresh" });
    if (url.includes("/health")) return send({ status: "ok" });
    if (url.includes("/providers/earnings")) return send({ earnings: [], total: 0 });
    if (url.includes("/providers/incentives")) return send({ incentives: [], total: 0 });
    if (url.includes("/providers/ledger")) return send({ entries: [], balance: 0 });
    if (url.includes("/providers/onboarding")) return send({ steps: [] });
    if (url.includes("/providers")) return send({ isAvailable: true });
    if (url.includes("/jobs/history")) return send({ jobs: [] });
    if (url.includes("/jobs/incoming")) return send({ jobs: [] });
    if (url.includes("/jobs")) return send({ jobs: [] });
    if (url.includes("/vehicles")) return send([]);
    if (url.includes("/orders")) return send({ orders: [] });
    if (url.includes("/notifications")) return send({ notifications: [] });
    if (url.includes("/kyc")) return send({ status: "approved", documents: [] });
    return send({});
  });
}

const mechanicWindow = (page) => page.getByRole("dialog", { name: "Mechanic navigation map" });
const customerWindow = (page) => page.getByRole("dialog", { name: "Customer navigation map" });

async function dragWithMouse(page, box, dx, dy) {
  const handle = page.getByRole("button", { name: "Move navigation window" });
  const hb = await handle.boundingBox();
  const startX = hb.x + hb.width / 2;
  const startY = hb.y + hb.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + dx, startY + dy, { steps: 12 });
  await page.mouse.up();
  // Let the release spring finish before measuring (it docks to a side).
  await page.waitForTimeout(450);

  const moved = await box.boundingBox();
  expect(moved.x).toBeGreaterThanOrEqual(8);
  expect(moved.y).toBeGreaterThanOrEqual(8);
  return moved;
}

test("mechanic: the navigation window stays on screen through every tab and can be moved", async ({ page }) => {
  await seedUser(page, MECHANIC);
  await mockBackend(page);
  await page.goto("/dashboard/mechanic?tab=home");

  const win = mechanicWindow(page);
  await expect(win).toBeVisible({ timeout: 20000 });
  const nav = page.getByRole("navigation", { name: "Dashboard" });
  await expect(nav.getByRole("button")).toHaveCount(5);

  const start = await win.boundingBox();

  // It follows the mechanic into every tab except the full Navigation tab.
  for (const label of ["Earnings", "History", "Support", "Home"]) {
    await nav.getByRole("button", { name: label, exact: true }).click();
    await expect(win).toBeVisible();
  }

  // Drag by hold on the title bar.
  const moved = await dragWithMouse(page, win, -70, -60);
  // Released left of centre → docked flush to the left edge (8px gutter).
  expect(Math.abs(moved.x - 8)).toBeLessThan(2);
  expect(moved.y).toBeLessThan(start.y - 30);

  // Full-screen Navigation unmounts the popup; leaving it restores the popup
  // exactly where the mechanic left it (session-scoped position).
  await nav.getByRole("button", { name: "Navigation", exact: true }).click();
  await expect(win).toHaveCount(0);
  await nav.getByRole("button", { name: "Earnings", exact: true }).click();
  await expect(win).toBeVisible();
  const restored = await win.boundingBox();
  expect(Math.abs(restored.x - moved.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(restored.y - moved.y)).toBeLessThanOrEqual(2);

  // Collapse to the pill, come back, and the page (nav) was never lost.
  await page.getByRole("button", { name: "Minimize navigation map" }).click();
  await expect(win).toHaveCount(0);
  await expect(nav).toBeVisible();
  await page.getByRole("button", { name: "Restore navigation map" }).click();
  await expect(win).toBeVisible();
  await expect(nav).toBeVisible();
});

test("customer: the navigation window follows them off the Service tab", async ({ page }) => {
  await seedUser(page, CUSTOMER);
  await mockBackend(page);
  await page.goto("/dashboard/customer?tab=schedule");

  const win = customerWindow(page);
  await expect(win).toBeVisible({ timeout: 20000 });

  const nav = page.getByRole("navigation", { name: "Dashboard" });
  for (const label of ["Vehicles", "History", "Store", "Schedule"]) {
    await nav.getByRole("button", { name: label, exact: true }).click();
    await expect(win).toBeVisible();
  }

  const start = await win.boundingBox();
  const moved = await dragWithMouse(page, win, -80, -40);
  expect(Math.abs(moved.x - 8)).toBeLessThan(2);
  expect(moved.y).toBeLessThan(start.y - 20);

  await nav.getByRole("button", { name: "History", exact: true }).click();
  await expect(win).toBeVisible();
});

test("mobile: the window can be dragged with a finger hold", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "Mobile Chrome", "touch input only exists in the mobile project");

  await seedUser(page, MECHANIC);
  await mockBackend(page);
  await page.goto("/dashboard/mechanic?tab=home");

  const win = mechanicWindow(page);
  await expect(win).toBeVisible({ timeout: 20000 });
  const start = await win.boundingBox();

  const handle = page.getByRole("button", { name: "Move navigation window" });
  const hb = await handle.boundingBox();
  const from = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 };
  const to = { x: from.x - 60, y: from.y - 70 };

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= 12; i += 1) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + ((to.x - from.x) * i) / 12, y: from.y + ((to.y - from.y) * i) / 12 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(450);

  const moved = await win.boundingBox();
  expect(Math.abs(moved.x - 8)).toBeLessThan(2);
  expect(moved.y).toBeLessThan(start.y - 30);
  // The page must not have scrolled instead of dragging the window.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
