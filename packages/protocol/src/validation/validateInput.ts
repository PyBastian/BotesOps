import { MAX_SEQUENCE_JUMP, WORLD_DEPTH, WORLD_WIDTH } from "../constants.js";
import type {
  PlayerInputMessage,
  PingWorldMessage,
} from "../messages/clientMessages.js";
import { clampWorldPoint } from "../simulation/geometry.js";
const plain = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;
const movement = (value: unknown): value is -1 | 0 | 1 =>
  value === -1 || value === 0 || value === 1;
export function validatePlayerInput(
  value: unknown,
  lastSequence: number,
): PlayerInputMessage | null {
  if (
    !plain(value) ||
    !Number.isInteger(value.sequence) ||
    (value.sequence as number) < 0 ||
    (value.sequence as number) <= lastSequence ||
    (value.sequence as number) > lastSequence + MAX_SEQUENCE_JUMP ||
    !movement(value.moveX) ||
    !movement(value.moveZ) ||
    !Number.isFinite(value.aimX) ||
    !Number.isFinite(value.aimZ)
  )
    return null;
  const aim = clampWorldPoint(
    { x: value.aimX as number, z: value.aimZ as number },
    WORLD_WIDTH,
    WORLD_DEPTH,
  );
  return {
    sequence: value.sequence as number,
    moveX: value.moveX,
    moveZ: value.moveZ,
    aimX: aim.x,
    aimZ: aim.z,
  };
}
export function validatePing(value: unknown): PingWorldMessage | null {
  if (
    !plain(value) ||
    !Number.isInteger(value.sequence) ||
    (value.sequence as number) < 0 ||
    !Number.isFinite(value.x) ||
    !Number.isFinite(value.z)
  )
    return null;
  const point = clampWorldPoint(
    { x: value.x as number, z: value.z as number },
    WORLD_WIDTH,
    WORLD_DEPTH,
  );
  return { x: point.x, z: point.z, sequence: value.sequence as number };
}
export function validateNonce(value: unknown): number | null {
  return plain(value) &&
    Number.isSafeInteger(value.nonce) &&
    (value.nonce as number) >= 0
    ? (value.nonce as number)
    : null;
}
