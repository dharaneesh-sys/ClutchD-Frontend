import { describe, it, expect } from "vitest";
import { shortDateFmt, weekdayDateFmt, hmsTimeFmt } from "@/components/charts/chart-formatters";

describe("chart date formatters", () => {
  it("formats real dates", () => {
    expect(shortDateFmt.format(new Date("2026-10-26T12:00:00Z"))).toMatch(/Oct/);
    expect(shortDateFmt.format("2026-10-26")).toMatch(/Oct/);
  });

  it("never throws on an invalid date value", () => {
    // A bare Intl.DateTimeFormat throws RangeError: Invalid time value here,
    // which unmounts the page that hosts the chart (and its bottom nav).
    expect(() => shortDateFmt.format(new Date("Mon"))).not.toThrow();
    expect(shortDateFmt.format(new Date("Mon"))).toBe("");
    expect(weekdayDateFmt.format("not-a-date")).toBe("");
    expect(hmsTimeFmt.format(undefined)).toBe("");
  });
});
