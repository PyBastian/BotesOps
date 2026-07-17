import { IslandState, IslandVertex } from "@game/protocol";
const rng = (seed: number) => () => (
  (seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0),
  ((seed ^ (seed >>> 14)) >>> 0) / 4294967296
);
export function hashSeed(value: string) {
  let h = 2166136261;
  for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function generateIslands(
  mapSize: number,
  coverage: number,
  seed: number,
  islandCount?: number,
): IslandState[] {
  const random = rng(seed),
    count = Math.max(3, Math.min(20, islandCount ?? Math.round(mapSize / 70))),
    target = mapSize * mapSize * coverage,
    radius = Math.sqrt(target / (Math.PI * count)),
    result: IslandState[] = [];
  for (let i = 0, attempts = 0; i < count && attempts < 200; attempts++) {
    const angle = random() * Math.PI * 2,
      distance = mapSize * (0.18 + random() * 0.23),
      x = Math.cos(angle) * distance,
      z = Math.sin(angle) * distance,
      r = radius * (0.75 + random() * 0.4);
    if (
      Math.abs(x) + r > mapSize / 2 - 15 ||
      Math.abs(z) + r > mapSize / 2 - 15 ||
      result.some(
        (o) => Math.hypot(x - o.centerX, z - o.centerZ) < r + o.radius + 10,
      )
    )
      continue;
    const island = new IslandState();
    Object.assign(island, {
      id: `island-${i}`,
      centerX: x,
      centerZ: z,
      radius: r,
      height: 3 + random() * 5,
      shapeSeed: Math.floor(random() * 1e9),
      vegetationSeed: Math.floor(random() * 1e9),
    });
    const vertices = 14 + Math.floor(random() * 7),
      broadPhase = random() * Math.PI * 2,
      detailPhase = random() * Math.PI * 2;
    for (let j = 0; j < vertices; j++) {
      const a = (j / vertices) * Math.PI * 2,
        variation =
          Math.sin(a * 2 + broadPhase) * 0.08 +
          Math.sin(a * 5 + detailPhase) * 0.045 +
          (random() - 0.5) * 0.055,
        vr = r * (0.96 + variation),
        v = new IslandVertex();
      v.x = x + Math.cos(a) * vr;
      v.z = z + Math.sin(a) * vr;
      island.vertices.push(v);
    }
    result.push(island);
    i++;
  }
  return result;
}
export function pointInIsland(
  x: number,
  z: number,
  island: IslandState,
  padding = 0,
) {
  return (
    Math.hypot(x - island.centerX, z - island.centerZ) <=
    island.radius + padding
  );
}
export function sampleIslandSignedDistance(
  island: IslandState,
  x: number,
  z: number,
) {
  return Math.hypot(x - island.centerX, z - island.centerZ) - island.radius;
}
export function sampleIslandHeight(island: IslandState, x: number, z: number) {
  return (
    island.height *
    Math.max(
      0,
      1 - Math.hypot(x - island.centerX, z - island.centerZ) / island.radius,
    )
  );
}
export function safeSpawn(
  index: number,
  mapSize: number,
  islands: IslandState[],
  players: Iterable<{ x: number; z: number }>,
  options: {
    islandDistance?: number;
    boatDistance?: number;
    spawnDistance?: number;
  } = {},
) {
  const candidates = Array.from({ length: 16 }, (_, i) => {
    const a = ((i + index) * Math.PI * 2) / 16;
    const distance = options.spawnDistance ?? mapSize * 0.36;
    return { x: Math.sin(a) * distance, z: Math.cos(a) * distance };
  });
  return (
    candidates.find(
      (p) =>
        !islands.some((i) =>
          pointInIsland(p.x, p.z, i, options.islandDistance ?? 8),
        ) &&
        ![...players].some(
          (b) =>
            Math.hypot(p.x - b.x, p.z - b.z) < (options.boatDistance ?? 12),
        ),
    ) ?? { x: 0, z: 0 }
  );
}
