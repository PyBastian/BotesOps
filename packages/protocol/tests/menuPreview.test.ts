import { describe, expect, it } from "vitest";
import {
  BOATS,
  blendOceanConfig,
  blendWindState,
  calculateWindState,
  createOceanConfig,
  damp,
  sampleHullBuoyancy,
} from "../src/index";

describe("menu ocean preview helpers", () => {
  it("creates deterministic but distinct wave fields from each room seed", () => {
    const first = createOceanConfig(41, 0.45);
    expect(createOceanConfig(41, 0.45)).toEqual(first);
    expect(createOceanConfig(42, 0.45).components).not.toEqual(
      first.components,
    );
  });

  it("keeps the shared hull sample points symmetric", () => {
    const points = BOATS.BALANCED_SKIF.handling.buoyancy.samplePoints;
    expect(points.reduce((sum, point) => sum + point.x, 0)).toBe(0);
    expect(points.reduce((sum, point) => sum + point.z, 0)).toBe(0);
    const sample = sampleHullBuoyancy(
      0,
      0.5,
      0,
      0,
      0,
      { seed: 1, seaLevel: 0, turbulence: 0, components: [] },
      points,
      24,
      0.4,
      0.5,
    );
    expect(sample.pitchTarget).toBe(0);
    expect(sample.rollTarget).toBe(0);
  });

  it("clamps rough-water angles and smooths an anchored return", () => {
    const sample = sampleHullBuoyancy(
      0,
      0,
      0,
      0,
      0,
      createOceanConfig(7, 1, undefined, 20),
      BOATS.BALANCED_SKIF.handling.buoyancy.samplePoints,
      24,
      0.1,
      0.12,
    );
    expect(Math.abs(sample.pitchTarget)).toBeLessThanOrEqual(0.1);
    expect(Math.abs(sample.rollTarget)).toBeLessThanOrEqual(0.12);
    expect(damp(3, 0, 0.45, 1)).toBeGreaterThan(0);
    expect(damp(3, 0, 0.45, 1)).toBeLessThan(3);
  });

  it("blends sea and wind conditions without replacing them abruptly", () => {
    const calm = createOceanConfig(1, 0.1);
    const rough = createOceanConfig(1, 0.9);
    const ocean = blendOceanConfig(calm, rough, 0.5);
    expect(ocean.turbulence).toBeCloseTo(0.5);
    const definition = {
      enabled: true,
      seed: 2,
      baseDirectionDeg: 0,
      directionMode: "fixed" as const,
      preset: {
        baseSpeed: 6,
        minimumSpeed: 2,
        maximumSpeed: 10,
        directionVariationDeg: 0,
        directionChangeSpeed: 0,
        gustFrequency: 0,
        gustStrength: 0,
        gustDurationSeconds: 0,
      },
    };
    const from = calculateWindState(definition, 0);
    const to = { ...from, directionX: 1, directionZ: 0, speed: 10 };
    const blended = blendWindState(from, to, 0.5);
    expect(blended.speed).toBeCloseTo((from.speed + 10) / 2);
    expect(blended.directionX).toBeGreaterThan(0);
    expect(blended.directionZ).toBeGreaterThan(0);
  });
});
