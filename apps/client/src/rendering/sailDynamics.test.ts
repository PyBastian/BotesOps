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

  it("exposes stronger pressure on a crosswind than a headwind", () => {
    const crosswind = sailResponse(
      {
        x: 10,
        z: 0,
        speed: 10,
        relativeAngle: Math.PI / 2,
      },
      1,
    );
    const headwind = sailResponse(
      {
        x: 0,
        z: -10,
        speed: 10,
        relativeAngle: Math.PI,
      },
      1,
    );
    expect(crosswind.pressure).toBeGreaterThan(headwind.pressure);
    expect(crosswind.windSide).toBe(1);
  });

  it("centers the boom and collapses billow into a headwind flutter", () => {
    const tailwind = sailResponse(
      { x: 0, z: 10, speed: 10, relativeAngle: 0 },
      1,
    );
    const headwind = sailResponse(
      { x: 0, z: -10, speed: 10, relativeAngle: Math.PI },
      1,
    );

    expect(tailwind.billow).toBeGreaterThan(headwind.billow * 4);
    expect(headwind.boomAngle).toBeCloseTo(0);
    expect(headwind.luff).toBe(true);
    expect(headwind.luffAmount).toBeGreaterThan(0.7);
  });

  it("sends the boom to the windward side on a crosswind", () => {
    const response = sailResponse(
      { x: 10, z: 0, speed: 10, relativeAngle: Math.PI / 2 },
      1,
      0.017,
      0.96,
    );

    expect(response.boomAngle).toBeCloseTo(0.96);
  });
});
