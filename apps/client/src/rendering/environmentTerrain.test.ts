import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENVIRONMENT_TERRAIN,
  buildIslandTerrainData,
  generateCoastalMask,
  generateOuterCoastline,
  sampleIslandTerrainHeight,
  type CoastalMaskData,
  type TerrainIsland,
} from "./environmentTerrain";

const island: TerrainIsland = {
  centerX: 42,
  centerZ: -9,
  radius: 12,
  height: 7,
  shapeSeed: 71,
  vegetationSeed: 93,
  vertices: [
    { x: 30, z: -9 },
    { x: 38, z: 2 },
    { x: 51, z: 0 },
    { x: 54, z: -10 },
    { x: 47, z: -20 },
    { x: 35, z: -18 },
  ],
};

function pixel(mask: CoastalMaskData, x: number, z: number) {
  const column = Math.max(
    0,
    Math.min(
      mask.resolution - 1,
      Math.floor((x / mask.extent + 0.5) * mask.resolution),
    ),
  );
  const row = Math.max(
    0,
    Math.min(
      mask.resolution - 1,
      Math.floor((z / mask.extent + 0.5) * mask.resolution),
    ),
  );
  const offset = (row * mask.resolution + column) * 4;
  return mask.data.slice(offset, offset + 4);
}

describe("deterministic environment terrain", () => {
  it("creates an irregular contour outside every square world-bound ray", () => {
    const a = generateOuterCoastline(
      200,
      1234,
      DEFAULT_ENVIRONMENT_TERRAIN,
      96,
    );
    const b = generateOuterCoastline(
      200,
      1234,
      DEFAULT_ENVIRONMENT_TERRAIN,
      96,
    );
    const other = generateOuterCoastline(
      200,
      1235,
      DEFAULT_ENVIRONMENT_TERRAIN,
      96,
    );
    expect(a).toEqual(b);
    expect(a).not.toEqual(other);
    expect(new Set(a.map((point) => Math.hypot(point.x, point.z).toFixed(2))).size).toBeGreaterThan(20);
    for (const point of a) {
      const angle = Math.atan2(point.z, point.x);
      const squareRadius =
        100 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
      expect(Math.hypot(point.x, point.z)).toBeGreaterThan(squareRadius);
    }
  });

  it("builds low sloped island terrain and samples the same surface", () => {
    const data = buildIslandTerrainData(
      [island],
      DEFAULT_ENVIRONMENT_TERRAIN,
    );
    const heights = data.positions.filter((_, index) => index % 3 === 1);
    const centerHeight = sampleIslandTerrainHeight(
      island,
      island.centerX,
      island.centerZ,
      DEFAULT_ENVIRONMENT_TERRAIN,
    );
    const beachHeight = sampleIslandTerrainHeight(
      island,
      island.centerX + island.radius * 0.9,
      island.centerZ,
      DEFAULT_ENVIRONMENT_TERRAIN,
    );
    expect(data.indices.length).toBeGreaterThan(0);
    expect(Math.max(...heights)).toBeLessThan(island.height * 0.32);
    expect(centerHeight).toBeGreaterThan(beachHeight);
    expect(beachHeight).toBeGreaterThanOrEqual(0);
  });

  it("encodes deep water, shallow coast, island land, and outer land", () => {
    const coastline = generateOuterCoastline(
      200,
      44,
      DEFAULT_ENVIRONMENT_TERRAIN,
      96,
    );
    const mask = generateCoastalMask(280, coastline, [island], 14, 96);
    const duplicate = generateCoastalMask(280, coastline, [island], 14, 96);
    expect(mask.data).toEqual(duplicate.data);
    expect(pixel(mask, 0, 0)[0]).toBeLessThan(24);
    expect(pixel(mask, 100, 0)[0]).toBeGreaterThan(80);
    expect(pixel(mask, island.centerX, island.centerZ)[2]).toBe(255);
    expect(pixel(mask, 132, 0)[2]).toBe(255);
  });
});
