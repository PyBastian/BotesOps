import { describe, expect, it } from "vitest";
import { apparentWind, sailResponse } from "./sailDynamics";

describe("visual sail dynamics", () => {
  it("subtracts boat velocity from world wind", () => {
    const result = apparentWind(
      { directionX: 0, directionZ: 1, speed: 10, gustMultiplier: 1 },
      0,
      4,
      0,
    );
    expect(result.speed).toBe(6);
    expect(result.relativeAngle).toBeCloseTo(0);
  });

  it("billows by deployment and luffs in weak wind", () => {
    const useful = sailResponse(
      { x: 0, z: 8, speed: 8, relativeAngle: 0 },
      0.5,
    );
    const calm = sailResponse({ x: 0, z: 1, speed: 1, relativeAngle: 0 }, 1);
    expect(useful.billow).toBeCloseTo(0.068);
    expect(calm.luff).toBe(true);
  });
});
