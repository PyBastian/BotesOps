import { describe, expect, it } from "vitest";
import {
  generateIslands,
  pointInIsland,
  sampleIslandSignedDistance,
  safeSpawn,
} from "../src/naval/IslandGenerator";
describe("island generation", () => {
  it("is deterministic, bounded and approximately covers target", () => {
    const a = generateIslands(300, 0.1, 123),
      b = generateIslands(300, 0.1, 123);
    expect(a.map((i) => [i.centerX, i.centerZ, i.radius])).toEqual(
      b.map((i) => [i.centerX, i.centerZ, i.radius]),
    );
    expect(a.length).toBeGreaterThanOrEqual(3);
    for (const island of a) {
      expect(Math.abs(island.centerX) + island.radius).toBeLessThan(135);
      expect(island.vertices.length).toBeGreaterThanOrEqual(8);
    }
    const coverage =
      a.reduce((sum, i) => sum + Math.PI * i.radius * i.radius, 0) /
      (300 * 300);
    expect(coverage).toBeGreaterThan(0.06);
    expect(coverage).toBeLessThan(0.14);
  });
  it("keeps spawns on water", () => {
    const islands = generateIslands(300, 0.1, 9),
      spawn = safeSpawn(0, 300, islands, []);
    expect(islands.some((i) => pointInIsland(spawn.x, spawn.z, i, 8))).toBe(
      false,
    );
  });
  it("reports signed shoreline distance", () => {
    const [island] = generateIslands(300, 0.1, 12);
    expect(island).toBeDefined();
    expect(
      sampleIslandSignedDistance(island!, island!.centerX, island!.centerZ),
    ).toBeLessThan(0);
    expect(
      sampleIslandSignedDistance(
        island!,
        island!.centerX + island!.radius + 8,
        island!.centerZ,
      ),
    ).toBeGreaterThan(0);
  });
});
