export interface TerrainPoint {
  x: number;
  z: number;
}

export interface TerrainIsland {
  centerX: number;
  centerZ: number;
  radius: number;
  height: number;
  shapeSeed: number;
  vegetationSeed: number;
  vertices: readonly TerrainPoint[];
}

export interface EnvironmentTerrainSettings {
  boundaryCoastlineWidth: number;
  coastlineVariation: number;
  beachWidth: number;
  wetSandWidth: number;
  shallowWaterWidth: number;
  outerLandHeight: number;
  islandHeightScale: number;
  islandSlope: number;
  terrainNoise: number;
  vegetationDensity: number;
  rockDensity: number;
}

export interface GeometryData {
  positions: number[];
  colors: number[];
  indices: number[];
}

export interface CoastalMaskData {
  data: Uint8Array;
  resolution: number;
  extent: number;
}

export const DEFAULT_ENVIRONMENT_TERRAIN: EnvironmentTerrainSettings = {
  boundaryCoastlineWidth: 28,
  coastlineVariation: 0.24,
  beachWidth: 7,
  wetSandWidth: 2.4,
  shallowWaterWidth: 13,
  outerLandHeight: 2.2,
  islandHeightScale: 0.24,
  islandSlope: 0.72,
  terrainNoise: 0.16,
  vegetationDensity: 0.28,
  rockDensity: 0.24,
};

const TAU = Math.PI * 2;

function finite(value: number | undefined, fallback: number, minimum = 0) {
  return Number.isFinite(value) ? Math.max(minimum, value!) : fallback;
}

export function normalizeTerrainSettings(
  value: Partial<EnvironmentTerrainSettings> | undefined,
): EnvironmentTerrainSettings {
  const defaults = DEFAULT_ENVIRONMENT_TERRAIN;
  return {
    boundaryCoastlineWidth: finite(
      value?.boundaryCoastlineWidth,
      defaults.boundaryCoastlineWidth,
      4,
    ),
    coastlineVariation: finite(
      value?.coastlineVariation,
      defaults.coastlineVariation,
    ),
    beachWidth: finite(value?.beachWidth, defaults.beachWidth, 0.5),
    wetSandWidth: finite(value?.wetSandWidth, defaults.wetSandWidth, 0.2),
    shallowWaterWidth: finite(
      value?.shallowWaterWidth,
      defaults.shallowWaterWidth,
      1,
    ),
    outerLandHeight: finite(
      value?.outerLandHeight,
      defaults.outerLandHeight,
      0.1,
    ),
    islandHeightScale: finite(
      value?.islandHeightScale,
      defaults.islandHeightScale,
      0.02,
    ),
    islandSlope: finite(value?.islandSlope, defaults.islandSlope, 0.08),
    terrainNoise: finite(value?.terrainNoise, defaults.terrainNoise),
    vegetationDensity: finite(
      value?.vegetationDensity,
      defaults.vegetationDensity,
    ),
    rockDensity: finite(value?.rockDensity, defaults.rockDensity),
  };
}

export function terrainRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value ^ (value >>> 15), 1 | value) + 0x6d2b79f5) | 0;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function hashNoise(seed: number, x: number, z: number) {
  let value = seed ^ Math.imul(Math.round(x * 31), 0x45d9f3b);
  value = Math.imul(
    value ^ Math.imul(Math.round(z * 29), 0x27d4eb2d),
    1 | value,
  );
  value ^= value >>> 15;
  return (value >>> 0) / 4294967295;
}

function smoothstep(value: number) {
  const amount = Math.max(0, Math.min(1, value));
  return amount * amount * (3 - 2 * amount);
}

function pushColor(target: number[], color: number) {
  target.push(
    ((color >> 16) & 255) / 255,
    ((color >> 8) & 255) / 255,
    (color & 255) / 255,
  );
}

/** A deterministic, outward-jagged contour that encloses the square simulation bounds. */
export function generateOuterCoastline(
  mapSize: number,
  seed: number,
  settings: EnvironmentTerrainSettings,
  segments = 128,
): TerrainPoint[] {
  const count = Math.max(32, Math.round(segments / 4) * 4);
  const half = mapSize / 2;
  const random = terrainRandom(seed ^ 0x51f15e);
  const phases = [random(), random(), random()].map((value) => value * TAU);
  const configuredVariation = settings.coastlineVariation;
  const variation = Math.min(
    settings.boundaryCoastlineWidth * 0.38,
    configuredVariation <= 1
      ? settings.boundaryCoastlineWidth * configuredVariation
      : configuredVariation,
  );
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * TAU;
    const xDirection = Math.cos(angle);
    const zDirection = Math.sin(angle);
    const squareRadius =
      half / Math.max(Math.abs(xDirection), Math.abs(zDirection), 0.0001);
    const noise =
      Math.sin(angle * 3 + phases[0]!) * 0.48 +
      Math.sin(angle * 7 + phases[1]!) * 0.3 +
      Math.sin(angle * 13 + phases[2]!) * 0.22;
    // Keep every inlet outside the authoritative square while allowing broad bays.
    const radius = squareRadius + 1.2 + variation * (0.56 + noise * 0.44);
    return { x: xDirection * radius, z: zDirection * radius };
  });
}

function polygonRadiusAtAngle(island: TerrainIsland, angle: number) {
  const directionX = Math.cos(angle);
  const directionZ = Math.sin(angle);
  let nearest = Number.POSITIVE_INFINITY;
  for (let index = 0; index < island.vertices.length; index++) {
    const first = island.vertices[index]!;
    const second = island.vertices[(index + 1) % island.vertices.length]!;
    const ax = first.x - island.centerX;
    const az = first.z - island.centerZ;
    const bx = second.x - island.centerX;
    const bz = second.z - island.centerZ;
    const edgeX = bx - ax;
    const edgeZ = bz - az;
    const cross = directionX * edgeZ - directionZ * edgeX;
    if (Math.abs(cross) < 0.000001) continue;
    const rayDistance = (ax * edgeZ - az * edgeX) / cross;
    const edgeAmount = (ax * directionZ - az * directionX) / cross;
    if (rayDistance >= 0 && edgeAmount >= 0 && edgeAmount <= 1)
      nearest = Math.min(nearest, rayDistance);
  }
  return Number.isFinite(nearest) ? nearest : island.radius;
}

function islandHeightAtRatio(
  island: TerrainIsland,
  ratio: number,
  x: number,
  z: number,
  settings: EnvironmentTerrainSettings,
) {
  if (ratio >= 1.04) return -0.16;
  const maximum = island.height * settings.islandHeightScale;
  const rise = smoothstep((1 - ratio) / settings.islandSlope);
  const noise =
    (hashNoise(island.shapeSeed, x, z) - 0.5) *
    maximum *
    settings.terrainNoise *
    rise;
  return 0.025 + maximum * rise + noise;
}

export function sampleIslandTerrainHeight(
  island: TerrainIsland,
  x: number,
  z: number,
  settings: EnvironmentTerrainSettings,
) {
  const dx = x - island.centerX;
  const dz = z - island.centerZ;
  const distance = Math.hypot(dx, dz);
  const boundary = polygonRadiusAtAngle(island, Math.atan2(dz, dx));
  return islandHeightAtRatio(
    island,
    distance / Math.max(0.001, boundary),
    x,
    z,
    settings,
  );
}

export function buildIslandTerrainData(
  islands: readonly TerrainIsland[],
  settings: EnvironmentTerrainSettings,
): GeometryData {
  const data: GeometryData = { positions: [], colors: [], indices: [] };
  const scales = [1.1, 1.03, 0.94, 0.8, 0.62, 0.42, 0.2] as const;
  const regionColors = [
    0xd8d995, // submerged sand
    0xb89c65, // wet sand
    0xe4c77f, // dry sand
    0xc79a5d, // upper beach
    0x8f754b, // soil
    0x5f9255, // coastal grass
    0x3f7c4c, // inland grass
  ] as const;
  for (const island of islands) {
    if (island.vertices.length < 3) continue;
    const base = data.positions.length / 3;
    for (const [ring, scale] of scales.entries()) {
      for (const [vertexIndex, vertex] of island.vertices.entries()) {
        const x = island.centerX + (vertex.x - island.centerX) * scale;
        const z = island.centerZ + (vertex.z - island.centerZ) * scale;
        data.positions.push(
          x,
          islandHeightAtRatio(island, scale, x, z, settings),
          z,
        );
        const exposedRock =
          ring >= 3 &&
          hashNoise(island.shapeSeed ^ 0x6ac1e, vertexIndex, ring) > 0.82;
        pushColor(data.colors, exposedRock ? 0x70847a : regionColors[ring]!);
      }
    }
    const count = island.vertices.length;
    for (let ring = 0; ring < scales.length - 1; ring++) {
      const current = base + ring * count;
      const next = current + count;
      for (let index = 0; index < count; index++) {
        const following = (index + 1) % count;
        data.indices.push(
          current + index,
          current + following,
          next + index,
          current + following,
          next + following,
          next + index,
        );
      }
    }
    const center = data.positions.length / 3;
    data.positions.push(
      island.centerX,
      sampleIslandTerrainHeight(
        island,
        island.centerX,
        island.centerZ,
        settings,
      ),
      island.centerZ,
    );
    pushColor(
      data.colors,
      hashNoise(island.shapeSeed, 0, 0) > 0.72 ? 0x70847a : 0x397547,
    );
    const lastRing = base + (scales.length - 1) * count;
    for (let index = 0; index < count; index++)
      data.indices.push(
        lastRing + index,
        center,
        lastRing + ((index + 1) % count),
      );
  }
  return data;
}

export function buildOuterTerrainData(
  coastline: readonly TerrainPoint[],
  settings: EnvironmentTerrainSettings,
  seed: number,
): GeometryData {
  const data: GeometryData = { positions: [], colors: [], indices: [] };
  if (coastline.length < 3) return data;
  const random = terrainRandom(seed ^ 0x78a5c3);
  const width = settings.boundaryCoastlineWidth;
  const offsets = [
    -1.2,
    0,
    settings.wetSandWidth,
    settings.wetSandWidth + settings.beachWidth,
    width,
    width * 2,
  ];
  const colors = [0xd8d995, 0xb89c65, 0xe4c77f, 0xc79a5d, 0x56804e, 0x3f7047];
  for (const [ring, offset] of offsets.entries()) {
    for (const point of coastline) {
      const radius = Math.hypot(point.x, point.z) || 1;
      const x = point.x + (point.x / radius) * offset;
      const z = point.z + (point.z / radius) * offset;
      const progress = ring / (offsets.length - 1);
      const noise = (random() - 0.5) * settings.terrainNoise;
      const height =
        ring === 0
          ? -0.18
          : ring === 1
            ? 0.025
            : settings.outerLandHeight * smoothstep(progress) * (1 + noise);
      data.positions.push(x, height, z);
      pushColor(data.colors, colors[ring]!);
    }
  }
  const count = coastline.length;
  for (let ring = 0; ring < offsets.length - 1; ring++) {
    const current = ring * count;
    const next = current + count;
    for (let index = 0; index < count; index++) {
      const following = (index + 1) % count;
      data.indices.push(
        current + index,
        current + following,
        next + index,
        current + following,
        next + following,
        next + index,
      );
    }
  }
  return data;
}

export function buildShorelineRibbonData(
  contours: readonly (readonly TerrainPoint[])[],
  width = 1.4,
): GeometryData {
  const data: GeometryData = { positions: [], colors: [], indices: [] };
  for (const contour of contours) {
    if (contour.length < 3) continue;
    const centerX =
      contour.reduce((sum, point) => sum + point.x, 0) / contour.length;
    const centerZ =
      contour.reduce((sum, point) => sum + point.z, 0) / contour.length;
    const base = data.positions.length / 3;
    for (const point of contour) {
      const dx = point.x - centerX;
      const dz = point.z - centerZ;
      const length = Math.hypot(dx, dz) || 1;
      data.positions.push(
        point.x - (dx / length) * width * 0.35,
        0.09,
        point.z - (dz / length) * width * 0.35,
      );
      pushColor(data.colors, 0xd8f4e6);
      data.positions.push(
        point.x + (dx / length) * width * 0.65,
        0.085,
        point.z + (dz / length) * width * 0.65,
      );
      pushColor(data.colors, 0xb9e5e6);
    }
    for (let index = 0; index < contour.length; index++) {
      const following = (index + 1) % contour.length;
      data.indices.push(
        base + index * 2,
        base + following * 2,
        base + index * 2 + 1,
        base + following * 2,
        base + following * 2 + 1,
        base + index * 2 + 1,
      );
    }
  }
  return data;
}

function pointInPolygon(
  x: number,
  z: number,
  polygon: readonly TerrainPoint[],
) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if (
      a.z > z !== b.z > z &&
      x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x
    )
      inside = !inside;
  }
  return inside;
}

function distanceToPolygon(
  x: number,
  z: number,
  polygon: readonly TerrainPoint[],
) {
  let distanceSquared = Number.POSITIVE_INFINITY;
  for (let index = 0; index < polygon.length; index++) {
    const first = polygon[index]!;
    const second = polygon[(index + 1) % polygon.length]!;
    const dx = second.x - first.x;
    const dz = second.z - first.z;
    const lengthSquared = dx * dx + dz * dz;
    const amount =
      lengthSquared > 0
        ? Math.max(
            0,
            Math.min(
              1,
              ((x - first.x) * dx + (z - first.z) * dz) / lengthSquared,
            ),
          )
        : 0;
    const px = first.x + dx * amount;
    const pz = first.z + dz * amount;
    distanceSquared = Math.min(distanceSquared, (x - px) ** 2 + (z - pz) ** 2);
  }
  return Math.sqrt(distanceSquared);
}

/** RGBA = shallow water, shoreline foam, land, normalized navigable depth. */
export function generateCoastalMask(
  extent: number,
  coastline: readonly TerrainPoint[],
  islands: readonly TerrainIsland[],
  shallowWaterWidth: number,
  resolution = 192,
): CoastalMaskData {
  const size = Math.max(16, Math.round(resolution));
  const data = new Uint8Array(size * size * 4);
  const foamWidth = Math.max(0.7, shallowWaterWidth * 0.12);
  for (let row = 0; row < size; row++) {
    const z = ((row + 0.5) / size - 0.5) * extent;
    for (let column = 0; column < size; column++) {
      const x = ((column + 0.5) / size - 0.5) * extent;
      const insideOuter = pointInPolygon(x, z, coastline);
      let waterDistance = insideOuter
        ? distanceToPolygon(x, z, coastline)
        : -distanceToPolygon(x, z, coastline);
      for (const island of islands) {
        const polygon = island.vertices;
        const distance = distanceToPolygon(x, z, polygon);
        waterDistance = Math.min(
          waterDistance,
          pointInPolygon(x, z, polygon) ? -distance : distance,
        );
      }
      const shallow =
        waterDistance <= 0
          ? 1
          : 1 - smoothstep(waterDistance / Math.max(0.001, shallowWaterWidth));
      const foam = 1 - smoothstep(Math.abs(waterDistance) / foamWidth);
      const offset = (row * size + column) * 4;
      data[offset] = Math.round(shallow * 255);
      data[offset + 1] = Math.round(foam * 255);
      data[offset + 2] = waterDistance <= 0 ? 255 : 0;
      data[offset + 3] = Math.round(
        Math.max(0, Math.min(1, waterDistance / shallowWaterWidth)) * 255,
      );
    }
  }
  return { data, resolution: size, extent };
}
