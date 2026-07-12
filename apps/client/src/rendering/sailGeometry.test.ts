import { describe, expect, it } from "vitest";
import { sailBounds } from "./sailGeometry";

describe("menu sail geometry", () => {
  it("keeps full and half sail centered around the mast", () => {
    const full = sailBounds(1);
    const half = sailBounds(0.5);
    expect(Math.abs(full.minX + full.maxX)).toBeLessThan(0.0001);
    expect(Math.abs(half.minX + half.maxX)).toBeLessThan(0.0001);
    expect(full.minX).toBe(half.minX);
    expect(full.maxX).toBe(half.maxX);
  });

  it("reefs vertically instead of cutting away one side", () => {
    const full = sailBounds(1);
    const half = sailBounds(0.5);
    expect(half.maxY - half.minY).toBeCloseTo((full.maxY - full.minY) / 2);
    expect(half.minY).toBeGreaterThan(full.minY);
  });
});
