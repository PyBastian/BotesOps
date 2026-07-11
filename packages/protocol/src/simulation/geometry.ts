import { clamp, type Position2 } from "./movement.js";
export function aimRotation(position: Position2, aim: Position2): number {
  return Math.atan2(aim.x - position.x, aim.z - position.z);
}
export function shortestAngleLerp(
  from: number,
  to: number,
  amount: number,
): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * clamp(amount, 0, 1);
}
export function clampWorldPoint(
  point: Position2,
  width: number,
  depth: number,
): Position2 {
  return {
    x: clamp(point.x, -width / 2, width / 2),
    z: clamp(point.z, -depth / 2, depth / 2),
  };
}
