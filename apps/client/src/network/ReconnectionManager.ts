const KEY = "game-reconnection";
export interface ReconnectData {
  token: string;
  roomCode: string;
  displayName: string;
  expiresAt: number;
}
export class ReconnectionManager {
  save(data: Omit<ReconnectData, "expiresAt">): void {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...data, expiresAt: Date.now() + 25_000 }),
    );
  }
  load(): ReconnectData | null {
    try {
      const value = JSON.parse(
        sessionStorage.getItem(KEY) ?? "null",
      ) as ReconnectData | null;
      if (!value || value.expiresAt <= Date.now()) {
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
    sessionStorage.removeItem(KEY);
  }
}
