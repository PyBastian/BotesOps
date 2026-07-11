export interface Position2 {
  x: number;
  z: number;
}
export interface MovementRequest {
  position: Position2;
  moveX: number;
  moveZ: number;
  speed: number;
  deltaSeconds: number;
  bounds: { width: number; depth: number; radius: number };
}
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
export function simulateMovement({
  position,
  moveX,
  moveZ,
  speed,
  deltaSeconds,
  bounds,
}: MovementRequest): Position2 {
  const length = Math.hypot(moveX, moveZ);
  const scale = length > 0 ? 1 / Math.max(1, length) : 0;
  const dt = clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.1);
  const halfWidth = bounds.width / 2 - bounds.radius;
  const halfDepth = bounds.depth / 2 - bounds.radius;
  return {
    x: clamp(position.x + moveX * scale * speed * dt, -halfWidth, halfWidth),
    z: clamp(position.z + moveZ * scale * speed * dt, -halfDepth, halfDepth),
  };
}
