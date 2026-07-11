import { describe, expect, it } from "vitest";
import {
  cannonArcAngles,
  clampToCircle,
  markerHeading,
  minimapWorldRadius,
  projectBoundary,
  projectWorldToMinimap,
} from "./MinimapProjection";

const projection = {
  centerX: 10,
  centerZ: 20,
  heading: 0,
  headingUp: false,
  radius: 100,
  worldRadius: 100,
};

describe("minimap projection", () => {
  it("projects north-up world coordinates", () => {
    expect(projectWorldToMinimap(60, 20, projection)).toEqual({ x: 50, y: 0 });
    expect(projectWorldToMinimap(10, 70, projection)).toEqual({ x: 0, y: -50 });
  });

  it("rotates heading-up coordinates around the player", () => {
    const eastFacing = { ...projection, heading: Math.PI / 2, headingUp: true };
    const east = projectWorldToMinimap(60, 20, eastFacing);
    const north = projectWorldToMinimap(10, 70, eastFacing);
    expect(east.x).toBeCloseTo(0);
    expect(east.y).toBeCloseTo(-50);
    expect(north.x).toBeCloseTo(-50);
    expect(north.y).toBeCloseTo(0);
  });

  it("clamps markers to the circular edge", () => {
    expect(clampToCircle({ x: 30, y: 40 }, 100, 5)).toEqual({
      x: 30,
      y: 40,
      clamped: false,
    });
    const result = clampToCircle({ x: 300, y: 400 }, 100, 5);
    expect(result.clamped).toBe(true);
    expect(Math.hypot(result.x, result.y)).toBeCloseTo(95);
  });

  it("converts zoom and arena boundaries", () => {
    expect(minimapWorldRadius(300, 1.5, false)).toBe(100);
    expect(minimapWorldRadius(300, 2, true)).toBe(162);
    expect(projectBoundary(300, 100, 200)).toBe(75);
  });

  it("converts headings and cannon arcs for map orientation", () => {
    expect(markerHeading(Math.PI / 2, Math.PI / 2, true)).toBeCloseTo(0);
    expect(markerHeading(Math.PI / 2, 0, false)).toBeCloseTo(Math.PI / 2);
    const arc = cannonArcAngles(-0.5, 0.5, Math.PI / 2, Math.PI / 2, true);
    expect(arc.start).toBeCloseTo(-Math.PI / 2 - 0.5);
    expect(arc.end).toBeCloseTo(-Math.PI / 2 + 0.5);
  });
});
