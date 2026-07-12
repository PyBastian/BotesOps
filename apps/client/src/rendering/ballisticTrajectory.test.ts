import { describe, expect, it } from "vitest";
import { sampleBallisticTrajectory } from "./ballisticTrajectory";

describe("ballistic trajectory", () => {
  it("stops at the sampled water surface", () => {
    const positions = new Float32Array(180);
    const result = sampleBallisticTrajectory(
      {
        origin: { x: 0, y: 2, z: 0 },
        velocity: { x: 0, y: 4, z: 10 },
        gravity: 9.81,
        stepSeconds: 0.05,
        maximumSegments: 60,
        waterHeight: () => 0,
      },
      positions,
    );
    expect(result.hit).toBe("WATER");
    expect(result.endY).toBeLessThanOrEqual(0);
    expect(result.endZ).toBeGreaterThan(0);
  });

  it("reports an obstruction before exhausting range", () => {
    const result = sampleBallisticTrajectory(
      {
        origin: { x: 0, y: 2, z: 0 },
        velocity: { x: 0, y: 0, z: 10 },
        gravity: 0,
        stepSeconds: 0.1,
        maximumSegments: 20,
        waterHeight: () => -10,
        obstructed: (_x, _y, z) => z >= 3,
      },
      new Float32Array(60),
    );
    expect(result.hit).toBe("OBSTRUCTION");
    expect(result.endZ).toBe(3);
  });
});
