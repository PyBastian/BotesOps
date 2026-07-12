export interface BallisticSampleOptions {
  origin: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  gravity: number;
  drag?: number;
  stepSeconds: number;
  maximumSegments: number;
  waterHeight: (x: number, z: number) => number;
  obstructed?: (x: number, y: number, z: number) => boolean;
}

export interface BallisticSampleResult {
  count: number;
  hit: "WATER" | "OBSTRUCTION" | "RANGE";
  endX: number;
  endY: number;
  endZ: number;
}

export function sampleBallisticTrajectory(
  options: BallisticSampleOptions,
  positions: Float32Array,
): BallisticSampleResult {
  const maximum = Math.min(
    options.maximumSegments,
    Math.floor(positions.length / 3),
  );
  let x = options.origin.x;
  let y = options.origin.y;
  let z = options.origin.z;
  let velocityX = options.velocity.x;
  let velocityY = options.velocity.y;
  let velocityZ = options.velocity.z;
  let hit: BallisticSampleResult["hit"] = "RANGE";
  let count = 0;
  for (; count < maximum; count++) {
    const offset = count * 3;
    positions[offset] = x;
    positions[offset + 1] = y;
    positions[offset + 2] = z;
    if (count > 0 && y <= options.waterHeight(x, z)) {
      hit = "WATER";
      count++;
      break;
    }
    if (count > 0 && options.obstructed?.(x, y, z)) {
      hit = "OBSTRUCTION";
      count++;
      break;
    }
    x += velocityX * options.stepSeconds;
    y += velocityY * options.stepSeconds;
    z += velocityZ * options.stepSeconds;
    const drag = Math.max(
      0,
      1 - (options.drag ?? 0) * options.stepSeconds,
    );
    velocityX *= drag;
    velocityY = (velocityY - options.gravity * options.stepSeconds) * drag;
    velocityZ *= drag;
  }
  const end = Math.max(0, count - 1) * 3;
  return {
    count,
    hit,
    endX: positions[end] ?? options.origin.x,
    endY: positions[end + 1] ?? options.origin.y,
    endZ: positions[end + 2] ?? options.origin.z,
  };
}
