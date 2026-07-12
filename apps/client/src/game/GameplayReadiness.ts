import type { Room } from "@colyseus/sdk";
import type { WorldState } from "@game/protocol";

export function assertGameplayReadiness(
  state: WorldState | undefined,
  localId: string,
) {
  if (!state) throw new Error("Room state is unavailable");
  if (!Number.isFinite(state.mapSize) || state.mapSize <= 0)
    throw new Error("Map size is invalid");
  if (
    !state.wind ||
    !Number.isFinite(state.wind.directionX) ||
    !Number.isFinite(state.wind.directionZ) ||
    !Number.isFinite(state.wind.speed)
  )
    throw new Error("Wind state is invalid");
  if (!state.islands) throw new Error("Island collection is unavailable");
  const local = state.players.get(localId);
  if (!local) throw new Error("Local player state is not ready");
  if (![local.x, local.y, local.z].every(Number.isFinite))
    throw new Error("Local player coordinates are invalid");
  return local;
}

export async function waitForGameplayReadiness(
  room: Room<WorldState>,
  timeoutMs = 5000,
) {
  const started = performance.now();
  let lastError = new Error("Gameplay state is not ready");
  while (performance.now() - started < timeoutMs) {
    try {
      return assertGameplayReadiness(room.state, room.sessionId);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Gameplay readiness timed out: ${lastError.message}`);
}
