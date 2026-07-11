import {
  PLAYER_MOVE_SPEED,
  PLAYER_RADIUS,
  WORLD_DEPTH,
  WORLD_WIDTH,
  aimRotation,
  simulateMovement,
  type PlayerInputMessage,
  type PlayerState,
  type WorldState,
} from "@game/protocol";
import type { PlayerInputQueue } from "./PlayerInputQueue.js";
export function simulateWorld(
  state: WorldState,
  queues: Map<string, PlayerInputQueue>,
  activeInputs: Map<string, PlayerInputMessage>,
  deltaMs: number,
): void {
  for (const [id, player] of state.players) {
    if (!player.connected) continue;
    const queued = queues.get(id)?.latest();
    if (queued) activeInputs.set(id, queued);
    const input = activeInputs.get(id);
    if (!input) continue;
    const next = simulateMovement({
      position: player,
      moveX: input.moveX,
      moveZ: input.moveZ,
      speed: PLAYER_MOVE_SPEED,
      deltaSeconds: deltaMs / 1000,
      bounds: { width: WORLD_WIDTH, depth: WORLD_DEPTH, radius: PLAYER_RADIUS },
    });
    player.x = next.x;
    player.z = next.z;
    player.rotationY = aimRotation(player, { x: input.aimX, z: input.aimZ });
    player.lastProcessedInputSequence = input.sequence;
  }
  state.serverTick++;
}
export function clearPlayerInput(
  id: string,
  queues: Map<string, PlayerInputQueue>,
  activeInputs: Map<string, PlayerInputMessage>,
): void {
  queues.get(id)?.clear();
  activeInputs.delete(id);
}
export function spawnPoint(index: number): Pick<PlayerState, "x" | "z"> {
  const angle = (index * Math.PI * 2) / 8;
  return { x: Math.cos(angle) * 3, z: Math.sin(angle) * 3 };
}
