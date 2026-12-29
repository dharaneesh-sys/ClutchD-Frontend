import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  native: vi.fn(),
  isSupported: vi.fn(() => Promise.resolve({ isSupported: true })),
  keepAwake: vi.fn(() => Promise.resolve()),
  allowSleep: vi.fn(() => Promise.resolve()),
}));

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: mocks.native } }));
vi.mock("@capacitor-community/keep-awake", () => ({
  KeepAwake: {
    isSupported: mocks.isSupported,
    keepAwake: mocks.keepAwake,
    allowSleep: mocks.allowSleep,
  },
}));

import { useKeepAwake } from "@/hooks/useKeepAwake";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useKeepAwake", () => {
  it("does nothing in the browser", () => {
    mocks.native.mockReturnValue(false);
    renderHook(() => useKeepAwake(true));
    expect(mocks.keepAwake).not.toHaveBeenCalled();
  });

  it("holds the screen awake while enabled and releases on cleanup", async () => {
    mocks.native.mockReturnValue(true);
    const { rerender } = renderHook(({ enabled }) => useKeepAwake(enabled), {
      initialProps: { enabled: true },
    });

    await waitFor(() => expect(mocks.keepAwake).toHaveBeenCalledTimes(1));

    rerender({ enabled: false });
    await waitFor(() => expect(mocks.allowSleep).toHaveBeenCalled());
  });

  it("skips devices without keep-awake support", async () => {
    mocks.native.mockReturnValue(true);
    mocks.isSupported.mockResolvedValueOnce({ isSupported: false });
    renderHook(() => useKeepAwake(true));
    await waitFor(() => expect(mocks.isSupported).toHaveBeenCalled());
    expect(mocks.keepAwake).not.toHaveBeenCalled();
  });
});
