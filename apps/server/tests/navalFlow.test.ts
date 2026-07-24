import type { Client } from "colyseus";
import { describe, expect, it, vi } from "vitest";
import {
  createOceanConfig,
  NAVAL_SERVER_MESSAGE,
  PlayerState,
  PowerupState,
  ProjectileState,
  WorldState,
  type ConnectionOptions,
} from "@game/protocol";
import {
  createRoomConfig,
  toRuntimeRowingDefinition,
  toRuntimeSailingDefinition,
  toRuntimeWindDefinition,
} from "@game/config";
import { gameConfig } from "../src/config/serverConfig.js";
import {
  fireProjectile,
  OVERCHARGE_GRACE_SECONDS,
  simulateNaval,
  type NavalRuntime,
} from "../src/naval/NavalSimulation.js";
import { WorldRoom } from "../src/rooms/WorldRoom.js";

function createRuntime(): NavalRuntime {
  return {
    inputs: new Map(),
    aimTargets: new Map(),
    triggerStarted: new Map(),
    lastShotSequence: new Map(),
    reloadUntil: new Map(),
    invulnerableUntil: new Map(),
    collisionCooldown: new Map(),
    environmentDamageCooldown: new Map(),
    recoveryUntil: new Map(),
    projectileCounter: 0,
    sailSequences: new Map(),
    sailCooldownUntil: new Map(),
    activePowerups: new Map(),
    powerupRespawns: new Map(),
  };
}

function createRoomHarness() {
  const roomConfig = createRoomConfig(gameConfig, {});
  const runtimeWind = toRuntimeWindDefinition(gameConfig);
  const windDefinition = {
    enabled: runtimeWind.enabled,
    preset: runtimeWind.presets[roomConfig.wind.preset]!,
    seed: runtimeWind.seed ^ roomConfig.ocean.seed,
    baseDirectionDeg: runtimeWind.baseDirectionDeg,
    directionMode: roomConfig.wind.direction_mode,
  };
  const oceanConfig = createOceanConfig(
    roomConfig.ocean.seed,
    roomConfig.ocean.turbulence,
    {
      seaLevel: gameConfig.ocean.physics.sea_level,
      components: gameConfig.ocean.physics.components.map((component) => ({
        directionX: component.direction_x,
        directionZ: component.direction_z,
        amplitude: component.amplitude,
        wavelength: component.wavelength,
        speed: component.speed,
        steepness: component.steepness,
        phase: component.phase,
      })),
    },
    roomConfig.ocean.amplitude_multiplier,
    roomConfig.ocean.speed_multiplier,
  );
  const state = new WorldState();
  Object.assign(state, {
    mapSize: roomConfig.map.size,
    worldWidth: roomConfig.map.size,
    worldDepth: roomConfig.map.size,
    turbulence: roomConfig.ocean.turbulence,
    mapSeed: roomConfig.ocean.seed,
    oceanSeed: roomConfig.ocean.seed,
    serverTickRateHz: roomConfig.server.tick_rate_hz,
    serverPatchRateMs: roomConfig.server.patch_rate_ms,
    windPreset: roomConfig.wind.preset,
  });
  const broadcast = vi.fn();
  return {
    state,
    navalRuntime: createRuntime(),
    roomConfig,
    oceanConfig,
    windDefinition,
    sailingDefinition: toRuntimeSailingDefinition(gameConfig),
    rowingDefinition: toRuntimeRowingDefinition(gameConfig),
    broadcast,
    clients: { getById: vi.fn() },
  } as unknown as WorldRoom;
}

function createBoat(id: string) {
  const boat = new PlayerState();
  Object.assign(boat, {
    id,
    displayName: id,
    x: 0,
    y: 0.5,
    z: 0,
    alive: true,
    invulnerable: false,
    maxHealth: 100,
    health: 100,
    boatDefinitionId: gameConfig.boats.default_definition_id,
    weaponDefinitionId: gameConfig.weapons.default_weapon_id,
    ammunitionDefinitionId: gameConfig.ammunition.default_ammunition_id,
    ammoId: gameConfig.ammunition.default_ammunition_id,
    weaponId: gameConfig.weapons.default_weapon_id,
  });
  return boat;
}

describe("authoritative naval flow", () => {
  it("authenticates and sanitizes a room join at the server boundary", () => {
    const room = new WorldRoom();
    room.roomConfig = createRoomConfig(gameConfig, {});
    const send = vi.fn();
    const client = {
      sessionId: "captain-1",
      send,
    } as unknown as Client;
    const options: ConnectionOptions = {
      displayName: "  Captain One  ",
      protocolVersion: gameConfig.game.protocol_version,
    };

    expect(() =>
      room.onAuth(client, { ...options, protocolVersion: -1 }),
    ).toThrow("Unsupported protocol version");
    room.onJoin(client, options);

    expect(room.state.players.get("captain-1")).toMatchObject({
      id: "captain-1",
      displayName: "Captain One",
      alive: true,
      health: room.state.players.get("captain-1")?.maxHealth,
    });
    expect(send).toHaveBeenCalled();
  });

  it("accepts one valid shot and rejects the duplicate sequence", () => {
    const room = createRoomHarness();
    const boat = createBoat("captain-1");
    room.state.players.set(boat.id, boat);
    room.navalRuntime.triggerStarted.set(boat.id, { time: 0, sequence: 7 });
    const send = vi.fn();
    room.clients.getById = vi.fn(() => ({ send }) as unknown as Client);

    expect(fireProjectile(room, boat.id, 7)).toBe(true);
    expect(room.state.projectiles.size).toBe(1);
    expect(room.broadcast).toHaveBeenCalledWith(
      NAVAL_SERVER_MESSAGE.SHOT_ACCEPTED,
      expect.objectContaining({
        ownerSessionId: boat.id,
        clientShotSequence: 7,
      }),
    );

    expect(fireProjectile(room, boat.id, 7)).toBe(false);
    expect(send).toHaveBeenCalledWith(
      NAVAL_SERVER_MESSAGE.SHOT_REJECTED,
      expect.objectContaining({ clientShotSequence: 7 }),
    );
  });

  it("cancels an overcharged cannon and applies its cooldown penalty", () => {
    const room = createRoomHarness();
    const boat = createBoat("captain-1");
    room.state.players.set(boat.id, boat);
    room.navalRuntime.triggerStarted.set(boat.id, { time: 0, sequence: 8 });
    const send = vi.fn();
    room.clients.getById = vi.fn(() => ({ send }) as unknown as Client);
    room.state.simulationTime =
      gameConfig.weapons.definitions.BASIC_CANNON!.maximum_charge_seconds +
      OVERCHARGE_GRACE_SECONDS;

    simulateNaval(room, room.state, room.navalRuntime, 1000 / 30);

    expect(room.navalRuntime.triggerStarted.has(boat.id)).toBe(false);
    expect(room.navalRuntime.reloadUntil.get(boat.id)).toBeGreaterThan(
      room.state.simulationTime,
    );
    expect(room.state.projectiles.size).toBe(0);
    expect(send).toHaveBeenCalledWith(NAVAL_SERVER_MESSAGE.SHOT_REJECTED, {
      clientShotSequence: 8,
      reason: "CANNON OVERHEATED",
      penaltySeconds: 1.25,
    });
  });

  it("damages another boat when a projectile hits", () => {
    const room = createRoomHarness();
    const shooter = createBoat("shooter");
    const target = createBoat("target");
    target.x = 10;
    room.state.playerDamageEnabled =
      room.roomConfig.playground.player_damage_enabled;
    expect(room.state.playerDamageEnabled).toBe(true);
    room.state.players.set(shooter.id, shooter);
    room.state.players.set(target.id, target);
    const projectile = new ProjectileState();
    Object.assign(projectile, {
      id: "projectile",
      ownerSessionId: shooter.id,
      definitionId: gameConfig.ammunition.default_ammunition_id,
      x: target.x,
      y: 4,
      z: target.z,
      expiresAtTick: 100,
    });
    room.state.projectiles.set(projectile.id, projectile);

    simulateNaval(room, room.state, room.navalRuntime, 1000 / 30);

    expect(target.health).toBeLessThan(target.maxHealth);
    expect(room.broadcast).toHaveBeenCalledWith(
      NAVAL_SERVER_MESSAGE.BOAT_DAMAGED,
      expect.objectContaining({ boatId: target.id }),
    );
  });

  it("lets projectiles pass through sail cloth", () => {
    const room = createRoomHarness();
    const shooter = createBoat("shooter");
    const target = createBoat("target");
    target.x = 10;
    room.state.players.set(shooter.id, shooter);
    room.state.players.set(target.id, target);
    const projectile = new ProjectileState();
    Object.assign(projectile, {
      id: "sail-projectile",
      ownerSessionId: shooter.id,
      definitionId: gameConfig.ammunition.default_ammunition_id,
      x: target.x + 0.7,
      y: target.y + 3,
      z: target.z - 0.15,
      expiresAtTick: 100,
    });
    room.state.projectiles.set(projectile.id, projectile);

    simulateNaval(room, room.state, room.navalRuntime, 1000 / 30);

    expect(target.health).toBe(target.maxHealth);
    expect(room.state.projectiles.has(projectile.id)).toBe(true);
  });

  it("collects a powerup and applies its authoritative effect", () => {
    const room = createRoomHarness();
    const boat = createBoat("captain");
    boat.health = 50;
    room.state.players.set(boat.id, boat);
    const powerup = new PowerupState();
    Object.assign(powerup, {
      id: "powerup-health",
      kind: "HEALTH",
      x: boat.x,
      z: boat.z,
    });
    room.state.powerups.set(powerup.id, powerup);

    simulateNaval(room, room.state, room.navalRuntime, 1000 / 30);

    expect(boat.health).toBe(85);
    expect(room.state.powerups.has(powerup.id)).toBe(false);
    expect(room.broadcast).toHaveBeenCalledWith(
      NAVAL_SERVER_MESSAGE.POWERUP_COLLECTED,
      expect.objectContaining({ playerId: boat.id, powerupId: "HEALTH" }),
    );
  });

  it("shortens reload time while rapid fire is active", () => {
    const room = createRoomHarness();
    const boat = createBoat("captain");
    room.state.players.set(boat.id, boat);
    room.navalRuntime.activePowerups.set(boat.id, new Map([["FIRE_RATE", 10]]));
    room.navalRuntime.triggerStarted.set(boat.id, { time: 0, sequence: 1 });

    expect(fireProjectile(room, boat.id, 1)).toBe(true);
    expect(room.navalRuntime.reloadUntil.get(boat.id)).toBeCloseTo(0.625);
  });

  it("runs a match countdown, publishes a winner, and resets on rematch", () => {
    const room = new WorldRoom();
    const winner = createBoat("winner");
    const rival = createBoat("rival");
    room.state.players.set(winner.id, winner);
    room.state.players.set(rival.id, rival);

    room.advanceMatch();
    expect(room.state.matchState).toBe("COUNTDOWN");
    expect(room.state.matchRound).toBe(1);

    room.state.simulationTime = room.state.matchCountdownEndsAt;
    room.advanceMatch();
    expect(room.state.matchState).toBe("PLAYING");

    winner.kills = 5;
    room.advanceMatch();
    expect(room.state).toMatchObject({
      matchState: "ENDING",
      winnerId: winner.id,
      rematchVotes: 0,
    });

    room.requestRematch(winner.id);
    expect(room.state.rematchVotes).toBe(1);
    room.requestRematch(rival.id);
    expect(room.state).toMatchObject({
      matchState: "COUNTDOWN",
      matchRound: 2,
      rematchVotes: 0,
    });
    expect(winner.kills).toBe(0);
  });

  it("advances input and automatically respawns a defeated boat", () => {
    const room = createRoomHarness();
    const movingBoat = createBoat("moving");
    room.state.players.set(movingBoat.id, movingBoat);
    room.navalRuntime.inputs.set(movingBoat.id, {
      sequence: 3,
      throttle: 1,
      steering: 0,
    });
    const before = { x: movingBoat.x, z: movingBoat.z };
    simulateNaval(room, room.state, room.navalRuntime, 1000 / 30);

    expect(movingBoat.lastProcessedInputSequence).toBe(3);
    expect(
      Math.hypot(movingBoat.x - before.x, movingBoat.z - before.z),
    ).toBeGreaterThan(0);

    const defeatedBoat = createBoat("defeated");
    Object.assign(defeatedBoat, {
      alive: false,
      health: 0,
      deaths: 1,
      respawnAt: 0,
    });
    room.state.players.set(defeatedBoat.id, defeatedBoat);
    simulateNaval(room, room.state, room.navalRuntime, 1000 / 30);

    expect(defeatedBoat).toMatchObject({
      alive: true,
      health: 100,
      invulnerable: true,
    });
    expect(room.broadcast).toHaveBeenCalledWith(
      NAVAL_SERVER_MESSAGE.BOAT_RESPAWNED,
      expect.objectContaining({ boatId: defeatedBoat.id }),
    );
  });
});
