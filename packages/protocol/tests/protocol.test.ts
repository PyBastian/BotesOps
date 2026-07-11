import { describe, expect, it } from "vitest";
import {
  PLAYER_RADIUS,
  ROOM_CODE_ALPHABET,
  WORLD_DEPTH,
  WORLD_WIDTH,
  aimRotation,
  clampWorldPoint,
  normalizeRoomCode,
  shortestAngleLerp,
  simulateMovement,
  validateDisplayName,
  validatePing,
  validatePlayerInput,
  validateRoomCode,
} from "../src/index";
const move = (moveX: number, moveZ: number, deltaSeconds = 1) =>
  simulateMovement({
    position: { x: 0, z: 0 },
    moveX,
    moveZ,
    speed: 6,
    deltaSeconds,
    bounds: { width: WORLD_WIDTH, depth: WORLD_DEPTH, radius: PLAYER_RADIUS },
  });
describe("room codes", () => {
  it("normalizes valid codes", () =>
    expect(validateRoomCode(" k7mt9r ")).toEqual({
      ok: true,
      value: "K7MT9R",
    }));
  it("enforces alphabet and length", () => {
    expect(validateRoomCode("ABC").ok).toBe(false);
    expect(validateRoomCode("ABCI01").ok).toBe(false);
    expect([...normalizeRoomCode("abcdefgh")]).toHaveLength(6);
    expect([..."AX4PGH"].every((c) => ROOM_CODE_ALPHABET.includes(c))).toBe(
      true,
    );
  });
});
describe("display names", () => {
  it("trims Unicode names", () =>
    expect(validateDisplayName("  José 猫  ")).toEqual({
      ok: true,
      value: "José 猫",
    }));
  it("rejects bounds and controls", () => {
    expect(validateDisplayName("x").ok).toBe(false);
    expect(validateDisplayName("x".repeat(21)).ok).toBe(false);
    expect(validateDisplayName("ok\nno").ok).toBe(false);
  });
});
describe("input", () => {
  it("accepts valid payload", () =>
    expect(
      validatePlayerInput(
        { sequence: 1, moveX: -1, moveZ: 0, aimX: 2, aimZ: 3 },
        0,
      )?.sequence,
    ).toBe(1));
  it.each([
    { sequence: 1, moveX: 2, moveZ: 0, aimX: 0, aimZ: 0 },
    { sequence: 1, moveX: 0, moveZ: 0, aimX: Infinity, aimZ: 0 },
    { sequence: -1, moveX: 0, moveZ: 0, aimX: 0, aimZ: 0 },
    { sequence: 1.2, moveX: 0, moveZ: 0, aimX: 0, aimZ: 0 },
  ])("rejects invalid input", (input) =>
    expect(validatePlayerInput(input, 0)).toBeNull(),
  );
  it("rejects stale input", () =>
    expect(
      validatePlayerInput(
        { sequence: 2, moveX: 0, moveZ: 0, aimX: 0, aimZ: 0 },
        2,
      ),
    ).toBeNull());
});
describe("movement and geometry", () => {
  it("moves axes and stays still", () => {
    expect(move(1, 0, 0.05).x).toBeCloseTo(0.3);
    expect(move(0, 1, 0.05).z).toBeCloseTo(0.3);
    expect(move(0, 0)).toEqual({ x: 0, z: 0 });
  });
  it("normalizes diagonals and clamps delta", () => {
    expect(Math.hypot(move(1, 1).x, move(1, 1).z)).toBeCloseTo(0.6);
  });
  it("clamps radius boundary", () =>
    expect(
      simulateMovement({
        position: { x: 39, z: 39 },
        moveX: 1,
        moveZ: 1,
        speed: 6,
        deltaSeconds: 1,
        bounds: { width: 80, depth: 80, radius: 0.6 },
      }),
    ).toEqual({ x: 39.4, z: 39.4 }));
  it("handles angles and points", () => {
    expect(aimRotation({ x: 0, z: 0 }, { x: 1, z: 0 })).toBeCloseTo(
      Math.PI / 2,
    );
    expect(shortestAngleLerp(Math.PI - 0.1, -Math.PI + 0.1, 0.5)).toBeCloseTo(
      Math.PI,
    );
    expect(clampWorldPoint({ x: 99, z: -99 }, 80, 80)).toEqual({
      x: 40,
      z: -40,
    });
  });
});
describe("ping", () => {
  it("validates and clamps", () =>
    expect(validatePing({ x: 100, z: -100, sequence: 1 })).toEqual({
      x: 40,
      z: -40,
      sequence: 1,
    }));
  it("rejects malformed coordinates", () =>
    expect(validatePing({ x: NaN, z: 0, sequence: 1 })).toBeNull());
});
