import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  native: vi.fn(),
  share: vi.fn(() => Promise.resolve()),
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: mocks.native } }));
vi.mock("@capacitor/share", () => ({ Share: { share: mocks.share } }));

import { shareText } from "@/lib/native/share";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.native.mockReturnValue(false);
  delete navigator.share;
});

describe("native share", () => {
  it("uses the Capacitor share sheet on a device", async () => {
    mocks.native.mockReturnValue(true);
    await expect(shareText({ title: "Invoice", text: "INV-1" })).resolves.toBe(true);
    expect(mocks.share).toHaveBeenCalledWith({ title: "Invoice", text: "INV-1", dialogTitle: "Invoice" });
  });

  it("falls back to the Web Share API in a browser", async () => {
    const webShare = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "share", { configurable: true, value: webShare });
    await expect(shareText({ title: "Invoice", text: "INV-1" })).resolves.toBe(true);
    expect(webShare).toHaveBeenCalledWith({ title: "Invoice", text: "INV-1" });
  });

  it("reports unavailability instead of throwing", async () => {
    await expect(shareText({ title: "Invoice", text: "INV-1" })).resolves.toBe(false);
  });

  it("swallows a dismissed/failed native sheet", async () => {
    mocks.native.mockReturnValue(true);
    mocks.share.mockRejectedValueOnce(new Error("cancelled"));
    await expect(shareText({ title: "Invoice", text: "INV-1" })).resolves.toBe(false);
  });
});
