import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReconnectionManager } from "./ReconnectionManager";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

describe("reconnection storage", () => {
  beforeEach(() => vi.stubGlobal("sessionStorage", memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it("round-trips valid data", () => {
    const manager = new ReconnectionManager();
    manager.save({
      token: "room-token",
      roomCode: "ABCD23",
      displayName: "Captain",
    });

    expect(manager.load()).toMatchObject({
      token: "room-token",
      roomCode: "ABCD23",
      displayName: "Captain",
    });
  });

  it("clears malformed or expired data", () => {
    const storage = memoryStorage();
    vi.stubGlobal("sessionStorage", storage);
    storage.setItem(
      "game-reconnection",
      JSON.stringify({
        token: "",
        roomCode: "not-valid",
        displayName: "Captain",
        expiresAt: Date.now() + 10_000,
      }),
    );

    const manager = new ReconnectionManager();
    expect(manager.load()).toBeNull();
    expect(storage.getItem("game-reconnection")).toBeNull();
  });

  it("tolerates unavailable browser storage", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    const manager = new ReconnectionManager();

    expect(() =>
      manager.save({
        token: "room-token",
        roomCode: "ABCD23",
        displayName: "Captain",
      }),
    ).not.toThrow();
    expect(manager.load()).toBeNull();
  });
});
