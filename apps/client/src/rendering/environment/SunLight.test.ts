import { describe, expect, it } from "vitest";
import { calculateSunDirection } from "./SunLight";

describe("sun lighting", () => {
  it("produces a finite normalized direction for configured elevations", () => {
    const direction = calculateSunDirection(38);
    expect(Object.values(direction).every(Number.isFinite)).toBe(true);
    expect(direction.length()).toBeCloseTo(1);
    expect(direction.y).toBeGreaterThan(0);
  });
});
