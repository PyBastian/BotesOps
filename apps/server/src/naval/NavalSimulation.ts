import {
  NAVAL_SERVER_MESSAGE,
  POWERUP_DEFINITIONS,
  PowerupState,
  ProjectileState,
  projectileStep,
  sampleOceanSurface,
  simulateBoat,
  splashDamage,
  projectileHitsBoat,
  calculateWeaponAimTarget,
  stepWeaponAim,
  type BoatInputMessage,
  type WeaponAimInput,
  type PlayerState,
  type WorldState,
  boatLocalDirection,
  boatLocalToWorld,
  calculateWindState,
  type SailState,
  type PowerupKind,
} from "@game/protocol";
import {
  calculateDamage,
  toRuntimeAmmunitionDefinition,
  toRuntimeBoatDefinition,
  toRuntimeWeaponDefinition,
  type RuntimeAmmunitionDefinition,
  type GameConfig,
} from "@game/config";
import { gameConfig } from "../config/serverConfig.js";
import type { WorldRoom } from "../rooms/WorldRoom.js";
import {
  pointInIsland,
  safeSpawn,
  sampleIslandHeight,
  sampleIslandSignedDistance,
} from "./IslandGenerator.js";
export interface NavalRuntime {
  inputs: Map<string, BoatInputMessage>;
  aimTargets: Map<string, WeaponAimInput>;
  triggerStarted: Map<string, { time: number; sequence: number }>;
  lastShotSequence: Map<string, number>;
  reloadUntil: Map<string, number>;
  invulnerableUntil: Map<string, number>;
  collisionCooldown: Map<string, number>;
  environmentDamageCooldown: Map<string, number>;
  recoveryUntil: Map<string, number>;
  projectileCounter: number;
  sailSequences: Map<string, number>;
  sailCooldownUntil: Map<string, number>;
  activePowerups: Map<string, Map<PowerupKind, number>>;
  powerupRespawns: Map<
    string,
    { kind: PowerupKind; x: number; z: number; respawnAt: number }
  >;
}

export const OVERCHARGE_GRACE_SECONDS = 0.75;

function createRoomOcean(room: WorldRoom) {
  return room.oceanConfig;
}

function boatDefinition(_room: WorldRoom, boat: PlayerState) {
  const value =
    gameConfig.boats.definitions[boat.boatDefinitionId] ??
    gameConfig.boats.definitions[gameConfig.boats.default_definition_id]!;
  return toRuntimeBoatDefinition(value);
}

function weaponDefinition(_room: WorldRoom, boat: PlayerState) {
  const value =
    gameConfig.weapons.definitions[boat.weaponDefinitionId] ??
    gameConfig.weapons.definitions[gameConfig.weapons.default_weapon_id]!;
  return toRuntimeWeaponDefinition(value);
}

function ammunitionDefinition(id: string) {
  const value =
    gameConfig.ammunition.definitions[id] ??
    gameConfig.ammunition.definitions[
      gameConfig.ammunition.default_ammunition_id
    ]!;
  return toRuntimeAmmunitionDefinition(value);
}

export function simulateNaval(
  room: WorldRoom,
  state: WorldState,
  runtime: NavalRuntime,
  deltaMs: number,
) {
  const dt = Math.min(0.1, deltaMs / 1000);
  state.simulationTime += dt;
  state.serverTick++;
  if (typeof room.advanceMatch === "function") {
    room.advanceMatch();
    if (state.matchState !== "PLAYING") return;
  }
  expireOverchargedWeapons(room, state, runtime);
  Object.assign(
    state.wind,
    calculateWindState(room.windDefinition, state.simulationTime),
  );
  const ocean = createRoomOcean(room);
  updatePowerups(state, runtime, ocean);
  for (const [id, boat] of state.players) {
    if (!boat.alive) {
      if (
        state.automaticRespawnEnabled &&
        state.simulationTime >= boat.respawnAt
      )
        respawn(room, state, runtime, boat);
      continue;
    }
    boat.invulnerable =
      (runtime.invulnerableUntil.get(id) ?? 0) > state.simulationTime;
    const input = runtime.inputs.get(id) ?? {
      sequence: boat.lastProcessedInputSequence,
      throttle: (boat.throttle || 0) as -1 | 0 | 1,
      steering: (boat.steering || 0) as -1 | 0 | 1,
    };
    const definition = boatDefinition(room, boat);
    const sailingInput =
      gameConfig.sailing.enabled &&
      room.sailingDefinition &&
      definition.sailing.supportsSail
        ? {
            rowing: room.rowingDefinition,
            sailing: room.sailingDefinition,
            wind: state.wind,
            boat: definition.sailing,
            runtime: {
              currentState: normalizeSailState(boat.sailState),
              targetState: normalizeSailState(boat.targetSailState),
              deployment: boat.sailDeployment,
              transitionStartedAtTick: boat.sailTransitionStartedAtTick,
            },
          }
        : undefined;
    const next = simulateBoat(
      {
        ...boat,
        yaw: boat.rotationY,
        sailState: normalizeSailState(boat.sailState),
        targetSailState: normalizeSailState(boat.targetSailState),
      },
      input,
      dt,
      state.mapSize,
      ocean,
      state.simulationTime,
      definition,
      sailingInput,
      activePowerup(runtime, id, "SPEED", state.simulationTime)
        ? (POWERUP_DEFINITIONS.SPEED.speedMultiplier ?? 1)
        : 1,
    );
    Object.assign(boat, next, {
      rotationY: next.yaw,
      throttle: input.throttle,
      steering: input.steering,
      lastProcessedInputSequence: input.sequence,
      sailState: next.sailState ?? "FURLED",
      targetSailState: next.targetSailState ?? "FURLED",
      sailDeployment: next.sailDeployment ?? 0,
      rowingForce: next.rowingForce ?? 0,
      sailingForce: next.sailingForce ?? 0,
      crosswindForce: next.crosswindForce ?? 0,
    });
    resolveIsland(room, boat, state, runtime);
    applyWeaponAim(room, boat, runtime.aimTargets.get(id), dt);
  }
  collectPowerups(room, state, runtime);
  if (state.boatCollisionEnabled) resolveBoatCollisions(room, state, runtime);
  updateTargets(room, state);
  for (const [id, p] of state.projectiles) {
    const def = ammunitionDefinition(p.definitionId);
    if (!def || state.serverTick >= p.expiresAtTick) {
      state.projectiles.delete(id);
      continue;
    }
    const previous = { x: p.x, y: p.y, z: p.z };
    Object.assign(p, projectileStep(p, dt, def.gravityScale, def.drag));
    const previousWater = sampleOceanSurface(
      previous.x,
      previous.z,
      state.simulationTime - dt,
      ocean,
    ).height;
    const oceanY = sampleOceanSurface(
      p.x,
      p.z,
      state.simulationTime,
      ocean,
    ).height;
    const previousClear = previous.y - previousWater;
    const nextClear = p.y - oceanY;
    if (previousClear > 0 && nextClear <= 0) {
      const ratio = previousClear / Math.max(0.001, previousClear - nextClear);
      impact(
        room,
        state,
        p,
        def,
        previous.x + (p.x - previous.x) * ratio,
        previous.y + (p.y - previous.y) * ratio,
        previous.z + (p.z - previous.z) * ratio,
        "water",
      );
      continue;
    }
    if (
      Math.abs(p.x) >
        state.mapSize * gameConfig.projectiles.boundary_multiplier ||
      Math.abs(p.z) > state.mapSize * gameConfig.projectiles.boundary_multiplier
    ) {
      impact(room, state, p, def, p.x, oceanY, p.z, "water");
      continue;
    }
    const island = state.islands.find((i) => segmentHitsIsland(previous, p, i));
    if (island) {
      impact(room, state, p, def, p.x, p.y, p.z, "land");
      continue;
    }
    const target = [...state.targets.values()].find(
      (t) =>
        t.health > 0 &&
        Math.hypot(p.x - t.x, p.z - t.z) < 1.3 &&
        Math.abs(p.y - t.y) < 1.8,
    );
    if (target) {
      target.health = 0;
      target.respawnAt =
        state.simulationTime + gameConfig.targets.respawn_seconds;
      room.broadcast(NAVAL_SERVER_MESSAGE.TARGET_HIT, {
        targetId: target.id,
        x: target.x,
        y: target.y,
        z: target.z,
      });
      impact(room, state, p, def, target.x, target.y, target.z, "target");
      continue;
    }
    for (const [boatId, boat] of state.players) {
      if (
        !boat.alive ||
        boat.invulnerable ||
        (boatId === p.ownerSessionId && state.serverTick - p.spawnedAtTick < 8)
      )
        continue;
      const definition = boatDefinition(room, boat);
      if (
        projectileHitsBoat(
          p.x,
          p.y,
          p.z,
          {
            ...boat,
            ...definition,
            mastHeight: definition.sailing.mastHeight,
          },
          def.radius,
        )
      ) {
        if (state.playerDamageEnabled)
          damage(room, state, boat, p.ownerSessionId, def.baseDamage, "direct");
        impact(room, state, p, def, p.x, p.y, p.z, "boat");
        break;
      }
    }
  }
}

function expireOverchargedWeapons(
  room: WorldRoom,
  state: WorldState,
  runtime: NavalRuntime,
) {
  for (const [clientId, started] of runtime.triggerStarted) {
    const boat = state.players.get(clientId);
    if (!boat?.alive) {
      runtime.triggerStarted.delete(clientId);
      continue;
    }
    const weapon = weaponDefinition(room, boat);
    if (
      state.simulationTime <
      started.time + weapon.maximumChargeSeconds + OVERCHARGE_GRACE_SECONDS
    )
      continue;
    runtime.triggerStarted.delete(clientId);
    runtime.reloadUntil.set(
      clientId,
      Math.max(
        runtime.reloadUntil.get(clientId) ?? 0,
        state.simulationTime + weapon.fireCooldownSeconds,
      ),
    );
    room.clients.getById(clientId)?.send(NAVAL_SERVER_MESSAGE.SHOT_REJECTED, {
      clientShotSequence: started.sequence,
      reason: "CANNON OVERHEATED",
      penaltySeconds: weapon.fireCooldownSeconds,
    });
  }
}

export function calculateIslandImpactDamage(
  impactSpeed: number,
  settings: GameConfig["collisions"]["island_damage"],
) {
  if (!settings.enabled) return 0;
  const excessSpeed = Math.max(0, impactSpeed - settings.minimum_impact_speed);
  return Math.min(
    settings.maximum_damage,
    excessSpeed * settings.damage_per_speed_unit,
  );
}
function normalizeSailState(value: string): SailState {
  return value === "HALF" || value === "FULL" ? value : "FURLED";
}
function applyWeaponAim(
  room: WorldRoom,
  boat: PlayerState,
  aim: WeaponAimInput | undefined,
  dt: number,
) {
  if (!aim) return;
  const target = calculateWeaponAimTarget(
      { ...boat, yaw: boat.rotationY },
      aim,
      weaponDefinition(room, boat),
    ),
    next = stepWeaponAim(
      { yaw: boat.cannonYaw, pitch: boat.cannonPitch },
      target,
      dt,
      weaponDefinition(room, boat),
    );
  boat.cannonYaw = next.yaw;
  boat.cannonPitch = next.pitch;
}
function resolveIsland(
  room: WorldRoom,
  boat: PlayerState,
  state: WorldState,
  runtime: NavalRuntime,
) {
  let shallow = false;
  let grounded = false;
  for (const island of state.islands) {
    const distance = sampleIslandSignedDistance(island, boat.x, boat.z);
    if (distance < gameConfig.islands.shallow_water_distance) shallow = true;
    if (distance < gameConfig.islands.collision_distance) {
      grounded = true;
      const length = Math.max(
        0.01,
        Math.hypot(boat.x - island.centerX, boat.z - island.centerZ),
      );
      const normalX = (boat.x - island.centerX) / length;
      const normalZ = (boat.z - island.centerZ) / length;
      const penetration = gameConfig.islands.collision_distance - distance;
      boat.x += normalX * penetration;
      boat.z += normalZ * penetration;
      const into = boat.velocityX * normalX + boat.velocityZ * normalZ;
      const impactSpeed = Math.max(0, -into);
      if (into < 0) {
        const bounce = gameConfig.collisions.shoreline_bounce;
        boat.velocityX -= normalX * into * (1 + bounce);
        boat.velocityZ -= normalZ * into * (1 + bounce);
      }
      boat.velocityX *= 0.88;
      boat.velocityZ *= 0.88;
      boat.linearSpeed =
        boat.velocityX * Math.sin(boat.rotationY) +
        boat.velocityZ * Math.cos(boat.rotationY);
      let collisionDamage = 0;
      let impactSent = false;
      const damageSettings = gameConfig.collisions.island_damage;
      const damageLast =
        runtime.environmentDamageCooldown.get(boat.id) ?? -Infinity;
      if (
        gameConfig.collisions.damage_enabled &&
        gameConfig.damage.environmental_enabled &&
        !boat.invulnerable &&
        state.simulationTime - damageLast >= damageSettings.cooldown_seconds
      ) {
        collisionDamage = calculateIslandImpactDamage(
          impactSpeed,
          damageSettings,
        );
        if (collisionDamage > 0) {
          runtime.environmentDamageCooldown.set(boat.id, state.simulationTime);
          damage(
            room,
            state,
            boat,
            "environment",
            collisionDamage,
            "environmental",
          );
          room.broadcast(NAVAL_SERVER_MESSAGE.BOAT_LAND_IMPACT, {
            boatId: boat.id,
            x: boat.x,
            y: boat.y,
            z: boat.z,
            impactSpeed,
            damage: collisionDamage,
            normalX,
            normalZ,
          });
          impactSent = true;
        }
      }
      const last = runtime.collisionCooldown.get(boat.id) ?? -Infinity;
      if (!impactSent && state.simulationTime - last > 0.35) {
        runtime.collisionCooldown.set(boat.id, state.simulationTime);
        room.broadcast(NAVAL_SERVER_MESSAGE.BOAT_LAND_IMPACT, {
          boatId: boat.id,
          x: boat.x,
          y: boat.y,
          z: boat.z,
          impactSpeed,
          damage: collisionDamage,
          normalX,
          normalZ,
        });
      }
    }
  }
  boat.inShallowWater = shallow;
  boat.grounded = grounded;
}
function resolveBoatCollisions(
  room: WorldRoom,
  state: WorldState,
  runtime: NavalRuntime,
) {
  const boats = [...state.players.values()].filter((boat) => boat.alive);
  for (let a = 0; a < boats.length; a++)
    for (let b = a + 1; b < boats.length; b++) {
      const first = boats[a]!,
        second = boats[b]!;
      const dx = second.x - first.x,
        dz = second.z - first.z;
      const distance = Math.max(0.001, Math.hypot(dx, dz));
      const minimum = gameConfig.collisions.boat_distance;
      if (distance >= minimum) continue;
      const nx = dx / distance,
        nz = dz / distance;
      const penetration = minimum - distance;
      first.x -= nx * penetration * 0.5;
      first.z -= nz * penetration * 0.5;
      second.x += nx * penetration * 0.5;
      second.z += nz * penetration * 0.5;
      const relative =
        (second.velocityX - first.velocityX) * nx +
        (second.velocityZ - first.velocityZ) * nz;
      if (relative < 0) {
        const impulse = Math.min(
          gameConfig.collisions.maximum_impulse,
          -(gameConfig.collisions.restitution * relative) / 2,
        );
        const firstMass = boatDefinition(room, first).massClass;
        const secondMass = boatDefinition(room, second).massClass;
        first.velocityX -= (nx * impulse) / firstMass;
        first.velocityZ -= (nz * impulse) / firstMass;
        second.velocityX += (nx * impulse) / secondMass;
        second.velocityZ += (nz * impulse) / secondMass;
      }
      first.linearSpeed =
        first.velocityX * Math.sin(first.rotationY) +
        first.velocityZ * Math.cos(first.rotationY);
      second.linearSpeed =
        second.velocityX * Math.sin(second.rotationY) +
        second.velocityZ * Math.cos(second.rotationY);
      const last = Math.max(
        runtime.collisionCooldown.get(first.id) ?? -Infinity,
        runtime.collisionCooldown.get(second.id) ?? -Infinity,
      );
      if (state.simulationTime - last > 0.35) {
        runtime.collisionCooldown.set(first.id, state.simulationTime);
        runtime.collisionCooldown.set(second.id, state.simulationTime);
        room.broadcast(NAVAL_SERVER_MESSAGE.LAND_IMPACT, {
          boatId: first.id,
          otherBoatId: second.id,
          x: (first.x + second.x) / 2,
          y: Math.max(first.y, second.y),
          z: (first.z + second.z) / 2,
          size: Math.min(2, Math.abs(relative) * 0.2),
        });
      }
    }
}
function segmentHitsIsland(
  previous: { x: number; y: number; z: number },
  next: { x: number; y: number; z: number },
  island: import("@game/protocol").IslandState,
) {
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const x = previous.x + (next.x - previous.x) * t;
    const z = previous.z + (next.z - previous.z) * t;
    if (
      pointInIsland(x, z, island) &&
      previous.y + (next.y - previous.y) * t <=
        sampleIslandHeight(island, x, z) + 0.2
    )
      return true;
  }
  return false;
}
function updateTargets(room: WorldRoom, state: WorldState) {
  const ocean = createRoomOcean(room);
  for (const target of state.targets.values()) {
    if (target.health <= 0 && state.simulationTime >= target.respawnAt)
      target.health = 1;
    target.y =
      sampleOceanSurface(target.x, target.z, state.simulationTime, ocean)
        .height + 0.55;
  }
}
function updatePowerups(
  state: WorldState,
  runtime: NavalRuntime,
  ocean: ReturnType<typeof createRoomOcean>,
) {
  for (const [id, pending] of runtime.powerupRespawns) {
    if (state.simulationTime < pending.respawnAt) continue;
    const powerup = new PowerupState();
    Object.assign(powerup, {
      id,
      kind: pending.kind,
      x: pending.x,
      z: pending.z,
      y:
        sampleOceanSurface(pending.x, pending.z, state.simulationTime, ocean)
          .height + 0.7,
    });
    state.powerups.set(id, powerup);
    runtime.powerupRespawns.delete(id);
  }
  for (const powerup of state.powerups.values())
    powerup.y =
      sampleOceanSurface(powerup.x, powerup.z, state.simulationTime, ocean)
        .height + 0.7;
}
function collectPowerups(
  room: WorldRoom,
  state: WorldState,
  runtime: NavalRuntime,
) {
  for (const boat of state.players.values()) {
    if (!boat.alive) continue;
    for (const [id, powerup] of state.powerups) {
      if (Math.hypot(boat.x - powerup.x, boat.z - powerup.z) > 2.8) continue;
      state.powerups.delete(id);
      runtime.powerupRespawns.set(id, {
        kind: powerup.kind,
        x: powerup.x,
        z: powerup.z,
        respawnAt: state.simulationTime + 15,
      });
      applyPowerup(room, state, runtime, boat, powerup.kind);
      break;
    }
  }
}
function applyPowerup(
  room: WorldRoom,
  state: WorldState,
  runtime: NavalRuntime,
  boat: PlayerState,
  kind: PowerupKind,
) {
  const definition = POWERUP_DEFINITIONS[kind];
  if (definition.durationSeconds > 0) {
    const effects = runtime.activePowerups.get(boat.id) ?? new Map();
    effects.set(
      kind,
      Math.max(
        effects.get(kind) ?? 0,
        state.simulationTime + definition.durationSeconds,
      ),
    );
    runtime.activePowerups.set(boat.id, effects);
  }
  if (definition.healthAmount)
    boat.health = Math.min(
      boat.maxHealth,
      boat.health + definition.healthAmount,
    );
  if (kind === "MAX_AMMO") {
    runtime.reloadUntil.set(boat.id, state.simulationTime);
    runtime.triggerStarted.delete(boat.id);
  }
  room.broadcast(NAVAL_SERVER_MESSAGE.POWERUP_COLLECTED, {
    playerId: boat.id,
    powerupId: kind,
    durationSeconds: definition.durationSeconds,
  });
}
function activePowerup(
  runtime: NavalRuntime,
  playerId: string,
  kind: PowerupKind,
  now: number,
) {
  const effects = runtime.activePowerups.get(playerId);
  const until = effects?.get(kind) ?? 0;
  if (until <= now) {
    effects?.delete(kind);
    return false;
  }
  return true;
}
function impact(
  room: WorldRoom,
  state: WorldState,
  p: ProjectileState,
  def: RuntimeAmmunitionDefinition,
  x: number,
  y: number,
  z: number,
  kind: string,
) {
  state.projectiles.delete(p.id);
  room.broadcast(
    kind === "water"
      ? NAVAL_SERVER_MESSAGE.WATER_IMPACT
      : kind === "land"
        ? NAVAL_SERVER_MESSAGE.LAND_IMPACT
        : NAVAL_SERVER_MESSAGE.EXPLOSION,
    { projectileId: p.id, x, y, z, size: def.behavior === "EXPLOSIVE" ? 2 : 1 },
  );
  if (def.splashRadius > 0 && state.playerDamageEnabled)
    for (const boat of state.players.values()) {
      if (!boat.alive || boat.invulnerable) continue;
      const amount = splashDamage(
        Math.hypot(x - boat.x, z - boat.z),
        def.splashRadius,
        def.splashDamage,
      );
      if (amount > 0)
        damage(room, state, boat, p.ownerSessionId, amount, "splash");
    }
}
function damage(
  room: WorldRoom,
  state: WorldState,
  boat: PlayerState,
  attacker: string,
  amount: number,
  kind: "direct" | "splash" | "collision" | "environmental",
  radius?: number,
) {
  const weaponPowerup =
    (kind === "direct" || kind === "splash") && state.players.has(attacker);
  const instaKill = weaponPowerup
    ? activePowerup(
        room.navalRuntime,
        attacker,
        "INSTA_KILL",
        state.simulationTime,
      )
    : false;
  const damageBoost = weaponPowerup
    ? activePowerup(room.navalRuntime, attacker, "DAMAGE", state.simulationTime)
      ? (POWERUP_DEFINITIONS.DAMAGE.damageMultiplier ?? 1)
      : 1
    : 1;
  const result = calculateDamage(
    {
      kind,
      baseDamage: instaKill ? boat.maxHealth : amount * damageBoost,
      distance: radius === undefined ? undefined : 0,
      radius,
      attackerId: attacker,
      targetId: boat.id,
      playerDamageEnabled: state.playerDamageEnabled,
    },
    gameConfig.damage,
  );
  if (result.amount <= 0) return;
  boat.health = Math.max(0, boat.health - result.amount);
  room.broadcast(NAVAL_SERVER_MESSAGE.BOAT_DAMAGED, {
    boatId: boat.id,
    health: boat.health,
  });
  if (boat.health === 0) {
    boat.alive = false;
    boat.deaths++;
    boat.respawnAt = state.simulationTime + gameConfig.respawn.delay_seconds;
    runtimeCancel(room, boat.id);
    const killer = state.players.get(attacker);
    if (killer && killer !== boat) killer.kills++;
    room.broadcast(NAVAL_SERVER_MESSAGE.BOAT_DESTROYED, {
      boatId: boat.id,
      attackerId: attacker,
    });
  }
}
function runtimeCancel(room: WorldRoom, id: string) {
  room.navalRuntime.triggerStarted.delete(id);
  room.navalRuntime.inputs.delete(id);
}
function respawn(
  room: WorldRoom,
  state: WorldState,
  runtime: NavalRuntime,
  boat: PlayerState,
) {
  const spawn = safeSpawn(
    boat.deaths,
    state.mapSize,
    [...state.islands],
    state.players.values(),
    {
      islandDistance: gameConfig.spawn.minimum_island_distance,
      boatDistance: gameConfig.spawn.minimum_boat_distance,
      spawnDistance: room.roomConfig.map.spawn_distance,
    },
  );
  Object.assign(boat, {
    x: spawn.x,
    z: spawn.z,
    y:
      sampleOceanSurface(
        spawn.x,
        spawn.z,
        state.simulationTime,
        createRoomOcean(room),
      ).height + 0.45,
    health: boat.maxHealth,
    alive: true,
    invulnerable: true,
    linearSpeed: 0,
    angularSpeed: 0,
    pitch: 0,
    roll: 0,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    yawVelocity: 0,
    pitchVelocity: 0,
    rollVelocity: 0,
    grounded: false,
    inShallowWater: false,
    sailState: "FURLED",
    targetSailState: "FURLED",
    sailDeployment: 0,
    rowingForce: 0,
    sailingForce: 0,
    crosswindForce: 0,
    sailTransitionStartedAtTick: state.serverTick,
  });
  runtime.invulnerableUntil.set(
    boat.id,
    state.simulationTime + gameConfig.respawn.immunity_seconds,
  );
  runtime.sailCooldownUntil.set(boat.id, state.simulationTime);
  room.broadcast(NAVAL_SERVER_MESSAGE.BOAT_RESPAWNED, { boatId: boat.id });
}
export function recoverBoat(room: WorldRoom, clientId: string) {
  const { state, navalRuntime: runtime } = room,
    boat = state.players.get(clientId),
    now = state.simulationTime;
  if (!boat || !boat.alive || now < (runtime.recoveryUntil.get(clientId) ?? 0))
    return false;
  const spawn = safeSpawn(
    boat.deaths + 1,
    state.mapSize,
    [...state.islands],
    state.players.values(),
    {
      islandDistance: gameConfig.spawn.minimum_island_distance,
      boatDistance: gameConfig.spawn.minimum_boat_distance,
      spawnDistance: room.roomConfig.map.spawn_distance,
    },
  );
  const ocean = createRoomOcean(room);
  Object.assign(boat, {
    x: spawn.x,
    y: sampleOceanSurface(spawn.x, spawn.z, now, ocean).height + 0.45,
    z: spawn.z,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    yawVelocity: 0,
    pitchVelocity: 0,
    rollVelocity: 0,
    pitch: 0,
    roll: 0,
    grounded: false,
    inShallowWater: false,
    invulnerable: true,
    sailState: "FURLED",
    targetSailState: "FURLED",
    sailDeployment: 0,
    rowingForce: 0,
    sailingForce: 0,
    crosswindForce: 0,
    sailTransitionStartedAtTick: state.serverTick,
  });
  runtime.invulnerableUntil.set(
    clientId,
    now + gameConfig.respawn.recovery_immunity_seconds,
  );
  runtime.recoveryUntil.set(
    clientId,
    now + gameConfig.respawn.recovery_cooldown_seconds,
  );
  runtime.sailCooldownUntil.set(clientId, now);
  runtime.inputs.delete(clientId);
  runtime.triggerStarted.delete(clientId);
  room.broadcast(NAVAL_SERVER_MESSAGE.BOAT_RESPAWNED, {
    boatId: clientId,
    recovered: true,
  });
  return true;
}
export function fireProjectile(
  room: WorldRoom,
  clientId: string,
  clientShotSequence: number,
) {
  const { state, navalRuntime: r } = room,
    boat = state.players.get(clientId);
  if (!boat?.alive)
    return reject(room, clientId, clientShotSequence, "Boat unavailable");
  const started = r.triggerStarted.get(clientId);
  r.triggerStarted.delete(clientId);
  const now = state.simulationTime,
    def = ammunitionDefinition(boat.ammoId),
    weapon = weaponDefinition(room, boat);
  if (
    started === undefined ||
    started.sequence !== clientShotSequence ||
    !def ||
    now < (r.reloadUntil.get(clientId) ?? 0) ||
    state.projectiles.size >= gameConfig.projectiles.max_active_per_room ||
    [...state.projectiles.values()].filter((p) => p.ownerSessionId === clientId)
      .length >= gameConfig.projectiles.max_active_per_player
  )
    return reject(
      room,
      clientId,
      clientShotSequence,
      "Weapon unavailable or reloading",
    );
  const charge = Math.min(
      1,
      Math.max(
        0,
        (now - started.time) /
          Math.max(
            0.001,
            weapon.maximumChargeSeconds - weapon.minimumChargeSeconds,
          ),
      ),
    ),
    speed =
      weapon.minimumMuzzleSpeed +
      (weapon.maximumMuzzleSpeed - weapon.minimumMuzzleSpeed) * charge,
    pitch = boat.cannonPitch,
    localDirection = {
      x: Math.sin(boat.cannonYaw) * Math.cos(pitch),
      y: Math.sin(pitch),
      z: Math.cos(boat.cannonYaw) * Math.cos(pitch),
    },
    pose = {
      x: boat.x,
      y: boat.y,
      z: boat.z,
      yaw: boat.rotationY,
      pitch: boat.pitch,
      roll: boat.roll,
    },
    direction = boatLocalDirection(pose, localDirection),
    muzzle = boatLocalToWorld(pose, {
      x: localDirection.x * 2,
      y: 1.2 + localDirection.y * 1.4,
      z: localDirection.z * 2,
    }),
    projectile = new ProjectileState(),
    id = `p${state.serverTick}-${r.projectileCounter++}`;
  Object.assign(projectile, {
    id,
    ownerSessionId: clientId,
    definitionId: boat.ammoId,
    x: muzzle.x,
    y: muzzle.y,
    z: muzzle.z,
    velocityX: direction.x * speed + boat.velocityX * 0.35,
    velocityY: direction.y * speed + boat.velocityY * 0.15,
    velocityZ: direction.z * speed + boat.velocityZ * 0.35,
    spawnedAtTick: state.serverTick,
    expiresAtTick:
      state.serverTick +
      Math.ceil(def.lifetimeSeconds * state.serverTickRateHz),
  });
  state.projectiles.set(id, projectile);
  const reloadMultiplier = activePowerup(r, clientId, "FIRE_RATE", now)
    ? (POWERUP_DEFINITIONS.FIRE_RATE.reloadMultiplier ?? 1)
    : 1;
  r.reloadUntil.set(clientId, now + def.reloadSeconds * reloadMultiplier);
  boat.velocityX -= direction.x * speed * 0.018;
  boat.velocityZ -= direction.z * speed * 0.018;
  boat.linearSpeed =
    boat.velocityX * Math.sin(boat.rotationY) +
    boat.velocityZ * Math.cos(boat.rotationY);
  room.broadcast(NAVAL_SERVER_MESSAGE.SHOT_ACCEPTED, {
    ownerSessionId: clientId,
    clientShotSequence,
    serverProjectileId: id,
    originX: projectile.x,
    originY: projectile.y,
    originZ: projectile.z,
    velocityX: projectile.velocityX,
    velocityY: projectile.velocityY,
    velocityZ: projectile.velocityZ,
    authoritativePower:
      weapon.minimumPower +
      (weapon.maximumPower - weapon.minimumPower) * charge,
  });
  return true;
}
function reject(
  room: WorldRoom,
  clientId: string,
  clientShotSequence: number,
  reason: string,
) {
  room.clients
    .getById(clientId)
    ?.send(NAVAL_SERVER_MESSAGE.SHOT_REJECTED, { clientShotSequence, reason });
  return false;
}
