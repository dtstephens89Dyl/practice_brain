import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHART_SECONDS,
  chartSeconds,
  formatDuration,
  parseDuration,
  scrollSpeed,
  stepScrollSpeed,
} from "../src/index";

describe("autoscroll (CHD-5)", () => {
  it("scroll speed comes from the duration and the chart height", () => {
    // 2000 px of chart in a 500 px window: 1500 px to travel in 150 s.
    expect(
      scrollSpeed({ chartHeight: 2000, viewHeight: 500, durationSeconds: 150 }),
    ).toBe(10);
    // Faster and slower steps scale it.
    expect(
      scrollSpeed({
        chartHeight: 2000,
        viewHeight: 500,
        durationSeconds: 150,
        speed: 150,
      }),
    ).toBe(15);
    // A chart that already fits never moves; a missing duration means 3:30.
    expect(
      scrollSpeed({ chartHeight: 400, viewHeight: 500, durationSeconds: 150 }),
    ).toBe(0);
    expect(
      scrollSpeed({ chartHeight: 710, viewHeight: 500, durationSeconds: 0 }),
    ).toBe(1);
  });

  it("takes the chart duration first, then the typed one, then 3:30", () => {
    expect(chartSeconds("{duration: 2:45}\n[G]Hi", 200)).toBe(165);
    expect(chartSeconds("[G]Hi", 200)).toBe(200);
    expect(chartSeconds("[G]Hi")).toBe(DEFAULT_CHART_SECONDS);
    expect(DEFAULT_CHART_SECONDS).toBe(210);
  });

  it("steps the speed by 10% between half and double", () => {
    expect(stepScrollSpeed(undefined, 1)).toBe(110);
    expect(stepScrollSpeed(100, -1)).toBe(90);
    expect(stepScrollSpeed(50, -1)).toBe(50);
    expect(stepScrollSpeed(200, 1)).toBe(200);
  });

  it("reads and writes song lengths as minutes and seconds", () => {
    expect(parseDuration("3:30")).toBe(210);
    expect(parseDuration(" 95 ")).toBe(95);
    expect(parseDuration("3:75")).toBeUndefined();
    expect(parseDuration("three")).toBeUndefined();
    expect(parseDuration("0")).toBeUndefined();
    expect(formatDuration(210)).toBe("3:30");
    expect(formatDuration(65)).toBe("1:05");
  });
});
