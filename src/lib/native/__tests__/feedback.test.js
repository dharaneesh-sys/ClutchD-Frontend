import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isNativePlatform: vi.fn(),
  selectionChanged: vi.fn(() => Promise.resolve()),
  impact: vi.fn(() => Promise.resolve()),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: mocks.isNativePlatform },
}));

vi.mock("@capacitor/haptics", () => ({
  Haptics: {
    selectionChanged: mocks.selectionChanged,
    impact: mocks.impact,
  },
  ImpactStyle: { Light: "LIGHT" },
}));

import { impactFeedback, selectionFeedback } from "@/lib/native/feedback";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.selectionChanged.mockResolvedValue();
  mocks.impact.mockResolvedValue();
});

describe("native haptics", () => {
  it("no-ops in the browser", () => {
    mocks.isNativePlatform.mockReturnValue(false);
    selectionFeedback();
    impactFeedback();
    expect(mocks.selectionChanged).not.toHaveBeenCalled();
    expect(mocks.impact).not.toHaveBeenCalled();
  });

  it("ticks on a native tab change", () => {
    mocks.isNativePlatform.mockReturnValue(true);
    selectionFeedback();
    expect(mocks.selectionChanged).toHaveBeenCalledTimes(1);
    expect(mocks.impact).not.toHaveBeenCalled();
  });

  it("uses a light impact on native dismissal", () => {
    mocks.isNativePlatform.mockReturnValue(true);
    impactFeedback();
    expect(mocks.impact).toHaveBeenCalledWith({ style: "LIGHT" });
    expect(mocks.selectionChanged).not.toHaveBeenCalled();
  });

  it("swallows a device haptics failure", async () => {
    mocks.isNativePlatform.mockReturnValue(true);
    mocks.selectionChanged.mockRejectedValue(new Error("no vibrator"));
    expect(() => selectionFeedback()).not.toThrow();
    await Promise.resolve();
  });
});
