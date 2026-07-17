import { Client, Room } from "colyseus";
import {
  CLIENT_MESSAGE,
  NAVAL_CLIENT_MESSAGE,
  NAVAL_SERVER_MESSAGE,
  SERVER_MESSAGE,
  WorldState,
  PlayerState,
  validateDisplayName,
  validateNonce,
  validateBoatInput,
  validateWeaponAim,
  validateTrigger,
  validateAmmo,
  validateSailState,
  validateNavalSettings,
  calculateWindState,
  type SailingDefinition,
  type RowingDefinition,
  type WindSimulationDefinition,
  type SailState,
  sanitizePlayerLoadout,
  type RoomPublicSummary,
  type PublicRoomRuntimeConfig,
  type ConnectionOptions,
  TargetState,
  PowerupState,
  POWERUP_KINDS,
  createOceanConfig,
  type OceanConfig,
} from "@game/protocol";
import {
  createRoomConfig,
  toRuntimeRowingDefinition,
  toRuntimeSailingDefinition,
  toRuntimeWindDefinition,
  withRoomSeed,
  type RoomRuntimeConfig,
} from "@game/config";
import { gameConfig } from "../config/serverConfig.js";
import { sailAssetStore } from "../assets/sailAssets.js";
import { RoomCodeService } from "./RoomCodeService.js";
import {
  generateIslands,
  hashSeed,
  safeSpawn,
} from "../naval/IslandGenerator.js";
import {
  fireProjectile,
  recoverBoat,
  simulateNaval,
  type NavalRuntime,
} from "../naval/NavalSimulation.js";
const COLORS = [
  0x67e8f9, 0xfda4af, 0xc4b5fd, 0x86efac, 0xfde68a, 0xfdba74, 0x93c5fd,
  0xf0abfc,
];
const MATCH_COUNTDOWN_SECONDS = 3;
const MATCH_DURATION_SECONDS = 300;
const MATCH_SCORE_LIMIT = 5;
const loadoutCatalog = {
  boatIds: new Set(
    Object.values(gameConfig.boats.definitions)
      .filter((definition) => definition.enabled)
      .map((definition) => definition.id),
  ),
  weaponIds: new Set(
    Object.values(gameConfig.weapons.definitions)
      .filter((definition) => definition.enabled)
      .map((definition) => definition.id),
  ),
  ammunitionIds: new Set(
    Object.values(gameConfig.ammunition.definitions)
      .filter((definition) => definition.enabled)
      .map((definition) => definition.id),
  ),
  hullColorIds: new Set(
    gameConfig.customization.hull_colors.map((definition) => definition.id),
  ),
  secondaryColorIds: new Set(
    gameConfig.customization.secondary_colors.map(
      (definition) => definition.id,
    ),
  ),
  trimColorIds: new Set(
    gameConfig.customization.trim_colors.map((definition) => definition.id),
  ),
  hullPatternIds: new Set(
    gameConfig.customization.hull_patterns.map((definition) => definition.id),
  ),
  emblemIds: new Set(
    gameConfig.customization.emblems.map((definition) => definition.id),
  ),
  weaponFinishIds: new Set(
    gameConfig.customization.weapon_finishes.map((definition) => definition.id),
  ),
  sailColorIds: new Set(
    gameConfig.customization.sail.colors.map((definition) => definition.id),
  ),
  sailPatternIds: new Set(
    gameConfig.customization.sail.patterns.map((definition) => definition.id),
  ),
  sailEmblemIds: new Set(
    gameConfig.customization.sail.emblems.map((definition) => definition.id),
  ),
  ropeColorIds: new Set(
    gameConfig.customization.sail.rope_colors.map(
      (definition) => definition.id,
    ),
  ),
  defaults: {
    boatDefinitionId: gameConfig.boats.default_definition_id,
    weaponDefinitionId: gameConfig.weapons.default_weapon_id,
    ammunitionDefinitionId: gameConfig.ammunition.default_ammunition_id,
    cosmeticProfile: {
      hullColorId: gameConfig.customization.default_hull_color_id,
      secondaryColorId: gameConfig.customization.default_secondary_color_id,
      trimColorId: gameConfig.customization.default_trim_color_id,
      hullPatternId: gameConfig.customization.default_hull_pattern_id,
      emblemId: gameConfig.customization.default_emblem_id,
      weaponFinishId: gameConfig.customization.default_weapon_finish_id,
    },
    sailCosmeticProfile: {
      sailColorId: gameConfig.customization.sail.default_sail_color_id,
      sailPatternId: gameConfig.customization.sail.default_sail_pattern_id,
      sailEmblemId: gameConfig.customization.sail.default_sail_emblem_id,
      ropeColorId: gameConfig.customization.sail.default_rope_color_id,
    },
  },
} as const;
export class WorldRoom extends Room<{ state: WorldState }> {
  state = new WorldState();
  maxClients = gameConfig.server.max_clients;
  patchRate = gameConfig.server.patch_rate_ms;
  autoDispose = true;
  // Movement (30 Hz) and aim (20 Hz) are separate authoritative streams;
  // leave a small margin for ammo, trigger, and latency messages.
  maxMessagesPerSecond = 60;
  private codes?: RoomCodeService;
  private readonly sailAssetRefs = new Map<string, string>();
  private readonly rematchVotes = new Set<string>();
  readonly navalRuntime: NavalRuntime = {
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
  roomConfig!: RoomRuntimeConfig;
  oceanConfig!: OceanConfig;
  windDefinition!: WindSimulationDefinition;
  sailingDefinition!: SailingDefinition;
  rowingDefinition!: RowingDefinition;
  async onCreate(options: ConnectionOptions) {
    this.codes = new RoomCodeService(this.presence);
    this.roomId = await this.codes.reserve();
    const requested = validateNavalSettings(options.settings);
    const seed = hashSeed(
      typeof requested.mapSeed === "string" ? requested.mapSeed : this.roomId,
    );
    this.roomConfig = withRoomSeed(
      createRoomConfig(gameConfig, requested),
      seed,
    );
    const s = this.roomConfig;
    const runtimeWind = toRuntimeWindDefinition(gameConfig);
    this.windDefinition = {
      preset: runtimeWind.presets[s.wind.preset]!,
      seed: runtimeWind.seed ^ s.ocean.seed,
      baseDirectionDeg: runtimeWind.baseDirectionDeg,
      directionMode: s.wind.direction_mode,
    };
    this.sailingDefinition = toRuntimeSailingDefinition(gameConfig);
    this.rowingDefinition = toRuntimeRowingDefinition(gameConfig);
    this.oceanConfig = createOceanConfig(
      s.ocean.seed,
      s.ocean.turbulence,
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
      s.ocean.amplitude_multiplier,
      s.ocean.speed_multiplier,
    );
    this.maxClients = s.room.max_players;
    this.patchRate = s.server.patch_rate_ms;
    this.maxMessagesPerSecond = gameConfig.server.max_messages_per_second;
    Object.assign(this.state, {
      worldWidth: s.map.size,
      worldDepth: s.map.size,
      turbulence: s.ocean.turbulence,
      islandCoverage: s.islands.coverage,
      mapSize: s.map.size,
      mapPreset: s.map.preset,
      seaState: s.ocean.sea_state,
      mapSeed: s.ocean.seed,
      oceanSeed: s.ocean.seed,
      maximumPlayers: s.room.max_players,
      serverTickRateHz: s.server.tick_rate_hz,
      serverPatchRateMs: s.server.patch_rate_ms,
      playerDamageEnabled: s.playground.player_damage_enabled,
      boatCollisionEnabled: s.playground.boat_collision_enabled,
      environmentalTargetsEnabled: s.playground.environmental_targets_enabled,
      automaticRespawnEnabled: s.playground.automatic_respawn_enabled,
      windPreset: s.wind.preset,
    });
    Object.assign(this.state.wind, calculateWindState(this.windDefinition, 0));
    this.state.islands.push(
      ...generateIslands(
        s.map.size,
        s.islands.coverage,
        this.state.mapSeed,
        gameConfig.islands.count,
      ),
    );
    if (this.state.environmentalTargetsEnabled && gameConfig.targets.enabled)
      this.spawnTargets();
    this.spawnPowerups();
    this.onMessage(NAVAL_CLIENT_MESSAGE.BOAT_INPUT, (client, payload) => {
      const current = this.navalRuntime.inputs.get(client.sessionId);
      const input = validateBoatInput(payload, current?.sequence ?? -1);
      if (input) this.navalRuntime.inputs.set(client.sessionId, input);
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.WEAPON_AIM, (client, payload) => {
      const current = this.navalRuntime.aimTargets.get(client.sessionId),
        aim = validateWeaponAim(
          payload,
          current?.inputSequence ?? -1,
          this.state.mapSize,
        );
      if (aim) this.navalRuntime.aimTargets.set(client.sessionId, aim);
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.TRIGGER_START, (client, payload) => {
      const trigger = validateTrigger(payload);
      const boat = this.state.players.get(client.sessionId);
      if (
        trigger &&
        this.state.matchState === "PLAYING" &&
        boat?.alive &&
        !boat.invulnerable &&
        !this.navalRuntime.triggerStarted.has(client.sessionId) &&
        trigger.clientShotSequence >
          (this.navalRuntime.lastShotSequence.get(client.sessionId) ?? -1) &&
        this.state.simulationTime >=
          (this.navalRuntime.reloadUntil.get(client.sessionId) ?? 0)
      ) {
        this.navalRuntime.triggerStarted.set(client.sessionId, {
          time: this.state.simulationTime,
          sequence: trigger.clientShotSequence,
        });
        this.navalRuntime.lastShotSequence.set(
          client.sessionId,
          trigger.clientShotSequence,
        );
      } else if (trigger)
        client.send(NAVAL_SERVER_MESSAGE.SHOT_REJECTED, {
          clientShotSequence: trigger.clientShotSequence,
          reason: "Weapon unavailable or reloading",
        });
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.TRIGGER_RELEASE, (client, payload) => {
      const trigger = validateTrigger(payload);
      if (trigger && this.state.matchState === "PLAYING")
        fireProjectile(this, client.sessionId, trigger.clientShotSequence);
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.TRIGGER_CANCEL, (client, payload) => {
      const trigger = validateTrigger(payload),
        active = this.navalRuntime.triggerStarted.get(client.sessionId);
      if (trigger && active?.sequence === trigger.clientShotSequence)
        this.navalRuntime.triggerStarted.delete(client.sessionId);
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.SELECT_AMMO, (client, payload) => {
      const ammo = validateAmmo(payload),
        boat = this.state.players.get(client.sessionId);
      if (
        ammo &&
        boat &&
        !this.navalRuntime.triggerStarted.has(client.sessionId)
      )
        boat.ammoId = ammo;
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.SET_SAIL_STATE, (client, payload) => {
      const message = validateSailState(
        payload,
        this.navalRuntime.sailSequences.get(client.sessionId) ?? -1,
      );
      const boat = this.state.players.get(client.sessionId);
      if (
        !message ||
        !boat?.alive ||
        !gameConfig.sailing.enabled ||
        !gameConfig.sailing.enabled ||
        !this.boatSupportsSail(boat.boatDefinitionId)
      )
        return;
      const now = this.state.simulationTime;
      if (
        now < (this.navalRuntime.sailCooldownUntil.get(client.sessionId) ?? 0)
      )
        return;
      if (boat.sailState !== boat.targetSailState) return;
      const current = boat.targetSailState as SailState;
      if (!isAdjacentSailState(current, message.sailState)) return;
      boat.targetSailState = message.sailState;
      boat.sailTransitionStartedAtTick = this.state.serverTick;
      this.navalRuntime.sailSequences.set(
        client.sessionId,
        message.inputSequence,
      );
      this.navalRuntime.sailCooldownUntil.set(
        client.sessionId,
        now + this.sailingDefinition.transition.minimumChangeIntervalSeconds,
      );
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.RECOVER_BOAT, (client) => {
      recoverBoat(this, client.sessionId);
    });
    this.onMessage(NAVAL_CLIENT_MESSAGE.REQUEST_REMATCH, (client) => {
      this.requestRematch(client.sessionId);
    });
    this.onMessage(CLIENT_MESSAGE.LATENCY_PROBE, (client, payload) => {
      const nonce = validateNonce(payload);
      if (nonce !== null) client.send(SERVER_MESSAGE.LATENCY_REPLY, { nonce });
    });
    this.setSimulationInterval(
      (delta) => simulateNaval(this, this.state, this.navalRuntime, delta),
      1000 / s.server.tick_rate_hz,
    );
    if (!gameConfig.environment.production)
      console.log(`Naval room ${this.roomId} created`);
  }
  onAuth(_client: Client, options: ConnectionOptions): true {
    if (options.protocolVersion !== gameConfig.game.protocol_version)
      throw new Error(
        `Unsupported protocol version. Expected ${gameConfig.game.protocol_version}.`,
      );
    if (!validateDisplayName(options.displayName).ok)
      throw new Error("Invalid display name.");
    return true;
  }
  onJoin(client: Client, options: ConnectionOptions) {
    const name = validateDisplayName(options.displayName);
    if (!name.ok) throw new Error(name.error);
    const normalized = sanitizePlayerLoadout(options.loadout, loadoutCatalog);
    const requestedBoat =
      gameConfig.boats.definitions[normalized.loadout.boatDefinitionId];
    const requestedWeapon =
      gameConfig.weapons.definitions[normalized.loadout.weaponDefinitionId];
    const requestedAmmo =
      gameConfig.ammunition.definitions[
        normalized.loadout.ammunitionDefinitionId
      ];
    const boatId = requestedBoat?.enabled
      ? requestedBoat.id
      : gameConfig.boats.default_definition_id;
    const weaponId = requestedWeapon?.enabled
      ? requestedWeapon.id
      : gameConfig.weapons.default_weapon_id;
    const ammoId =
      requestedAmmo?.enabled &&
      gameConfig.weapons.definitions[
        weaponId
      ]!.compatible_ammunition_ids.includes(requestedAmmo.id)
        ? requestedAmmo.id
        : gameConfig.ammunition.default_ammunition_id;
    const cosmeticProfile = { ...normalized.loadout.cosmeticProfile };
    if (!gameConfig.workshop.enable_custom_colors) {
      delete cosmeticProfile.hullColor;
      delete cosmeticProfile.deckColor;
      delete cosmeticProfile.weaponColor;
    }
    const sailCosmeticProfile = {
      ...normalized.loadout.sailCosmeticProfile,
    };
    if (!gameConfig.workshop.enable_custom_colors) {
      delete sailCosmeticProfile.sailColor;
      delete sailCosmeticProfile.ropeColor;
    }
    const requestedCustomSail = sailCosmeticProfile.customSail;
    const missingCustomSail = Boolean(
      requestedCustomSail &&
        (!gameConfig.workshop.enable_custom_sail_upload ||
          !sailAssetStore.has(requestedCustomSail.assetId)),
    );
    if (missingCustomSail) delete sailCosmeticProfile.customSail;
    const loadout = {
      ...normalized.loadout,
      boatDefinitionId: boatId,
      weaponDefinitionId: weaponId,
      ammunitionDefinitionId: ammoId,
      cosmeticProfile,
      sailCosmeticProfile,
    };
    const cosmetics = loadout.cosmeticProfile;
    const customSail = loadout.sailCosmeticProfile.customSail;
    const boatDefinition = gameConfig.boats.definitions[boatId]!;
    const boat = new PlayerState(),
      spawn = safeSpawn(
        this.state.players.size,
        this.state.mapSize,
        [...this.state.islands],
        this.state.players.values(),
        {
          islandDistance: gameConfig.spawn.minimum_island_distance,
          boatDistance: gameConfig.spawn.minimum_boat_distance,
          spawnDistance: this.roomConfig.map.spawn_distance,
        },
      );
    Object.assign(boat, {
      id: client.sessionId,
      displayName: name.value,
      x: spawn.x,
      y: 0.5,
      z: spawn.z,
      color: COLORS[this.state.players.size % COLORS.length],
      boatDefinitionId: boatId,
      weaponDefinitionId: weaponId,
      ammunitionDefinitionId: ammoId,
      ammoId,
      weaponId,
      maxHealth: boatDefinition.max_health,
      health: boatDefinition.max_health,
      hullColorId: cosmetics.hullColorId,
      secondaryColorId: cosmetics.secondaryColorId,
      trimColorId: cosmetics.trimColorId,
      hullPatternId: cosmetics.hullPatternId,
      emblemId: cosmetics.emblemId,
      weaponFinishId: cosmetics.weaponFinishId,
      hullColor: cosmetics.hullColor ?? "",
      deckColor: cosmetics.deckColor ?? "",
      weaponColor: cosmetics.weaponColor ?? "",
      sailColorId: loadout.sailCosmeticProfile.sailColorId,
      sailPatternId: loadout.sailCosmeticProfile.sailPatternId,
      sailEmblemId: loadout.sailCosmeticProfile.sailEmblemId,
      ropeColorId: loadout.sailCosmeticProfile.ropeColorId,
      sailColor: loadout.sailCosmeticProfile.sailColor ?? "",
      ropeColor: loadout.sailCosmeticProfile.ropeColor ?? "",
      customSailAssetId: customSail?.assetId ?? "",
      customSailFit: customSail?.fit ?? "COVER",
      customSailScale: customSail?.scale ?? 1,
      customSailOffsetX: customSail?.offsetX ?? 0,
      customSailOffsetY: customSail?.offsetY ?? 0,
      customSailRotation: customSail?.rotation ?? 0,
      customSailMirrorX: customSail?.mirrorX ?? false,
      customSailMirrorY: customSail?.mirrorY ?? false,
      customSailOpacity: customSail?.opacity ?? 1,
      customSailTint: customSail?.tint ?? "",
      customSailPreserveColors: customSail?.preserveColors ?? true,
      velocityX: 0,
      velocityY: 0,
      velocityZ: 0,
      yawVelocity: 0,
      pitchVelocity: 0,
      rollVelocity: 0,
      grounded: false,
      inShallowWater: false,
    });
    boat.color = cosmetics.hullColor
      ? Number.parseInt(cosmetics.hullColor.slice(1), 16)
      : (gameConfig.customization.hull_colors.find(
          (color) => color.id === cosmetics.hullColorId,
        )?.value ?? boat.color);
    this.state.players.set(client.sessionId, boat);
    if (customSail && sailAssetStore.retain(customSail.assetId))
      this.sailAssetRefs.set(client.sessionId, customSail.assetId);
    client.send(NAVAL_SERVER_MESSAGE.LOADOUT_SANITIZED, {
      changed:
        normalized.changed ||
        boatId !== normalized.loadout.boatDefinitionId ||
        weaponId !== normalized.loadout.weaponDefinitionId ||
        ammoId !== normalized.loadout.ammunitionDefinitionId ||
        missingCustomSail ||
        JSON.stringify(cosmeticProfile) !==
          JSON.stringify(normalized.loadout.cosmeticProfile) ||
        JSON.stringify(sailCosmeticProfile) !==
          JSON.stringify(normalized.loadout.sailCosmeticProfile),
      loadout,
    });
    this.navalRuntime.invulnerableUntil.set(
      client.sessionId,
      this.state.simulationTime + 2,
    );
    this.beginCountdownIfNeeded();
  }
  onDrop(client: Client) {
    const boat = this.state.players.get(client.sessionId);
    if (boat) boat.connected = false;
    this.cancel(client.sessionId);
    this.rematchVotes.delete(client.sessionId);
    this.state.rematchVotes = this.rematchVotes.size;
    if (![...this.state.players.values()].some((player) => player.connected))
      this.resetToWaiting();
    void this.allowReconnection(
      client,
      gameConfig.server.reconnection_window_seconds,
    );
  }
  onReconnect(client: Client) {
    const boat = this.state.players.get(client.sessionId);
    if (boat) boat.connected = true;
  }
  publicSummary(): RoomPublicSummary {
    return {
      roomCode: this.roomId,
      playerCount: this.state.players.size,
      maxPlayers: this.maxClients,
      mapSize: this.state.mapSize,
      turbulencePreset: `${Math.round(this.state.turbulence * 100)}% sea state`,
      islandCoverage: this.state.islandCoverage,
      allowedBoatIds: Object.values(gameConfig.boats.definitions)
        .filter((definition) => definition.enabled)
        .map((definition) => definition.id),
      allowedWeaponIds: Object.values(gameConfig.weapons.definitions)
        .filter((definition) => definition.enabled)
        .map((definition) => definition.id),
      allowedAmmunitionIds: Object.values(gameConfig.ammunition.definitions)
        .filter((definition) => definition.enabled)
        .map((definition) => definition.id),
      matchState: this.state.matchState,
      joinable:
        this.state.matchState !== "ENDING" &&
        this.state.players.size < this.maxClients,
    };
  }
  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    this.releaseSailAsset(client.sessionId);
    this.cancel(client.sessionId);
    this.navalRuntime.reloadUntil.delete(client.sessionId);
    this.navalRuntime.invulnerableUntil.delete(client.sessionId);
    this.navalRuntime.lastShotSequence.delete(client.sessionId);
    this.navalRuntime.collisionCooldown.delete(client.sessionId);
    this.navalRuntime.environmentDamageCooldown.delete(client.sessionId);
    this.navalRuntime.recoveryUntil.delete(client.sessionId);
    this.navalRuntime.sailSequences.delete(client.sessionId);
    this.navalRuntime.sailCooldownUntil.delete(client.sessionId);
    this.navalRuntime.activePowerups.delete(client.sessionId);
    this.rematchVotes.delete(client.sessionId);
    this.state.rematchVotes = this.rematchVotes.size;
    if (this.state.players.size === 0) this.resetToWaiting();
  }
  async onDispose() {
    for (const sessionId of this.sailAssetRefs.keys())
      this.releaseSailAsset(sessionId);
    if (this.codes) await this.codes.release(this.roomId);
  }
  private releaseSailAsset(sessionId: string) {
    const assetId = this.sailAssetRefs.get(sessionId);
    if (!assetId) return;
    sailAssetStore.release(assetId);
    this.sailAssetRefs.delete(sessionId);
  }
  private cancel(id: string) {
    this.navalRuntime.inputs.delete(id);
    this.navalRuntime.aimTargets.delete(id);
    this.navalRuntime.triggerStarted.delete(id);
  }
  private spawnTargets() {
    for (let i = 0; i < gameConfig.targets.count; i++) {
      const angle =
        (i / Math.max(1, gameConfig.targets.count)) * Math.PI * 2 + 0.4;
      const distance = this.state.mapSize * 0.22 + (i % 2) * 18;
      const x = Math.sin(angle) * distance;
      const z = Math.cos(angle) * distance;
      if (
        this.state.islands.some(
          (island) =>
            Math.hypot(x - island.centerX, z - island.centerZ) <
            island.radius + 10,
        )
      )
        continue;
      const target = new TargetState();
      Object.assign(target, { id: `target-${i}`, x, z });
      this.state.targets.set(target.id, target);
    }
  }
  private spawnPowerups() {
    for (const [index, kind] of POWERUP_KINDS.entries()) {
      const occupied = [
        ...this.state.players.values(),
        ...this.state.powerups.values(),
      ];
      const spawn = safeSpawn(
        index + 8,
        this.state.mapSize,
        [...this.state.islands],
        occupied,
        {
          islandDistance: 10,
          boatDistance: 7,
          spawnDistance: this.state.mapSize * 0.2,
        },
      );
      const powerup = new PowerupState();
      Object.assign(powerup, {
        id: `powerup-${index}`,
        kind,
        x: spawn.x,
        y: 0.7,
        z: spawn.z,
      });
      this.state.powerups.set(powerup.id, powerup);
    }
  }

  publicRoomConfig(): PublicRoomRuntimeConfig {
    return {
      mapSize: this.state.mapSize,
      mapPreset: this.state.mapPreset,
      seaState: this.state.seaState,
      oceanSeed: this.state.oceanSeed,
      islandCoverage: this.state.islandCoverage,
      maximumPlayers: this.maxClients,
      playerDamageEnabled: this.state.playerDamageEnabled,
      boatCollisionEnabled: this.state.boatCollisionEnabled,
      environmentalTargetsEnabled: this.state.environmentalTargetsEnabled,
      serverTickRateHz: this.state.serverTickRateHz,
      serverPatchRateMs: this.state.serverPatchRateMs,
    };
  }

  advanceMatch() {
    const state = this.state;
    if (state.matchState === "WAITING") {
      this.beginCountdownIfNeeded();
      return;
    }
    if (
      state.matchState === "COUNTDOWN" &&
      state.simulationTime >= state.matchCountdownEndsAt
    ) {
      state.matchState = "PLAYING";
      state.matchEndsAt = state.simulationTime + MATCH_DURATION_SECONDS;
      return;
    }
    if (state.matchState !== "PLAYING") return;
    const players = [...state.players.values()].filter(
      (player) => player.connected,
    );
    if (players.length === 0) {
      this.resetToWaiting();
      return;
    }
    const scored = players.filter(
      (player) => player.kills >= MATCH_SCORE_LIMIT,
    );
    if (scored.length > 0) {
      this.endMatch(scored[0]!.id);
      return;
    }
    if (state.simulationTime < state.matchEndsAt) return;
    const highest = Math.max(0, ...players.map((player) => player.kills));
    const leaders = players.filter((player) => player.kills === highest);
    this.endMatch(leaders.length === 1 ? leaders[0]!.id : "");
  }

  private beginCountdownIfNeeded() {
    if (
      this.state.matchState !== "WAITING" ||
      ![...this.state.players.values()].some((player) => player.connected)
    )
      return;
    this.state.matchState = "COUNTDOWN";
    this.state.matchCountdownEndsAt =
      this.state.simulationTime + MATCH_COUNTDOWN_SECONDS;
    this.state.matchEndsAt = 0;
    this.state.winnerId = "";
    this.state.rematchVotes = 0;
    this.state.matchRound++;
  }

  private endMatch(winnerId: string) {
    this.state.matchState = "ENDING";
    this.state.winnerId = winnerId;
    this.state.matchEndsAt = this.state.simulationTime;
    this.state.rematchVotes = 0;
    this.rematchVotes.clear();
    this.state.projectiles.clear();
    this.state.powerups.clear();
    this.navalRuntime.powerupRespawns.clear();
    this.navalRuntime.activePowerups.clear();
    this.spawnPowerups();
    this.navalRuntime.triggerStarted.clear();
    this.navalRuntime.inputs.clear();
    this.navalRuntime.aimTargets.clear();
  }

  requestRematch(sessionId: string) {
    if (this.state.matchState !== "ENDING") return;
    const player = this.state.players.get(sessionId);
    if (!player?.connected) return;
    this.rematchVotes.add(sessionId);
    this.state.rematchVotes = this.rematchVotes.size;
    const connected = [...this.state.players.values()].filter(
      (candidate) => candidate.connected,
    );
    if (
      connected.length > 0 &&
      connected.every((candidate) => this.rematchVotes.has(candidate.id))
    )
      this.resetMatch();
  }

  private resetMatch() {
    this.state.projectiles.clear();
    this.state.powerups.clear();
    this.navalRuntime.powerupRespawns.clear();
    this.navalRuntime.activePowerups.clear();
    this.spawnPowerups();
    this.state.targets.forEach((target) => {
      target.health = 1;
      target.respawnAt = 0;
    });
    this.navalRuntime.inputs.clear();
    this.navalRuntime.aimTargets.clear();
    this.navalRuntime.triggerStarted.clear();
    this.navalRuntime.reloadUntil.clear();
    this.navalRuntime.lastShotSequence.clear();
    this.navalRuntime.collisionCooldown.clear();
    this.navalRuntime.environmentDamageCooldown.clear();
    this.navalRuntime.recoveryUntil.clear();
    this.navalRuntime.sailSequences.clear();
    this.navalRuntime.sailCooldownUntil.clear();
    this.rematchVotes.clear();
    this.state.rematchVotes = 0;
    this.state.winnerId = "";
    this.state.matchState = "COUNTDOWN";
    this.state.matchCountdownEndsAt =
      this.state.simulationTime + MATCH_COUNTDOWN_SECONDS;
    this.state.matchEndsAt = 0;
    this.state.matchRound++;
    for (const boat of this.state.players.values()) {
      Object.assign(boat, {
        health: boat.maxHealth,
        alive: true,
        invulnerable: true,
        respawnAt: 0,
        kills: 0,
        deaths: 0,
        linearSpeed: 0,
        angularSpeed: 0,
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
        sailTransitionStartedAtTick: this.state.serverTick,
      });
      this.navalRuntime.invulnerableUntil.set(
        boat.id,
        this.state.simulationTime + 2,
      );
    }
  }

  private resetToWaiting() {
    this.rematchVotes.clear();
    this.state.matchState = "WAITING";
    this.state.matchCountdownEndsAt = 0;
    this.state.matchEndsAt = 0;
    this.state.winnerId = "";
    this.state.rematchVotes = 0;
  }

  private boatSupportsSail(id: string) {
    return gameConfig.boats.definitions[id]?.sailing.supports_sail === true;
  }
}

function isAdjacentSailState(current: SailState, target: SailState) {
  return (
    (current === "FURLED" && target === "HALF") ||
    (current === "HALF" && (target === "FURLED" || target === "FULL")) ||
    (current === "FULL" && target === "HALF")
  );
}
