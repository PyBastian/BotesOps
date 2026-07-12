import { describe, expect, it } from "vitest";
import { PlayerState, WorldState } from "@game/protocol";
import { assertGameplayReadiness } from "./GameplayReadiness";

describe("gameplay readiness", () => {
  it("requires a valid map and local player", () => {
    const state = new WorldState();
    state.mapSize = 300;
    const player = new PlayerState();
    player.id = "local";
    player.x = 4;
    state.players.set("local", player);
    expect(assertGameplayReadiness(state, "local")).toBe(player);
    expect(() => assertGameplayReadiness(state, "missing")).toThrow(
      "Local player state is not ready",
    );
  });

  it("rejects invalid coordinates and map sizes", () => {
    const state = new WorldState();
    const player = new PlayerState();
    state.players.set("local", player);
    state.mapSize = 0;
    expect(() => assertGameplayReadiness(state, "local")).toThrow(
      "Map size is invalid",
    );
    const invalidCoordinates = {
      mapSize: 300,
      wind: state.wind,
      islands: [],
      players: new Map([["local", { x: Number.NaN, y: 0, z: 0 }]]),
    } as unknown as WorldState;
    expect(() => assertGameplayReadiness(invalidCoordinates, "local")).toThrow(
      "Local player coordinates are invalid",
    );
  });
});
