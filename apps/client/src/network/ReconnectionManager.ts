import { validateDisplayName, validateRoomCode } from "@game/protocol";

const KEY = "game-reconnection";
export interface ReconnectData {
  token: string;
  roomCode: string;
  displayName: string;
  expiresAt: number;
}
export class ReconnectionManager {
  save(data: Omit<ReconnectData, "expiresAt">): void {
    try {
      sessionStorage.setItem(
        KEY,
        JSON.stringify({ ...data, expiresAt: Date.now() + 25_000 }),
      );
    } catch {
      // Reconnection is best-effort when storage is unavailable or full.
    }
  }
  load(): ReconnectData | null {
    try {
      const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (!isReconnectData(value) || value.expiresAt <= Date.now()) {
        this.clear();
        return null;
      }
      return value;
    } catch {
      this.clear();
      return null;
    }
  }
  clear(): void {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Ignore storage failures while cleaning up stale state.
    }
  }
}

function isReconnectData(value: unknown): value is ReconnectData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return (
    typeof data.token === "string" &&
    data.token.length > 0 &&
    data.token.length <= 4096 &&
    validateRoomCode(data.roomCode).ok &&
    validateDisplayName(data.displayName).ok &&
    typeof data.expiresAt === "number" &&
    Number.isFinite(data.expiresAt)
  );
}
