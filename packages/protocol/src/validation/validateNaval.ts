import {
  DEFAULT_ISLAND_COVERAGE,
  DEFAULT_MAP_SIZE,
  MAX_MAP_SIZE,
  MIN_MAP_SIZE,
} from "../constants.js";
import type { NavalRoomSettings } from "../naval/definitions.js";
import { DEFAULT_PLAYGROUND_RULES } from "../naval/definitions.js";
import type {
  BoatInputMessage,
  WeaponAimInput,
  WeaponTriggerReleaseMessage,
  WeaponTriggerStartMessage,
} from "../messages/clientMessages.js";
import type { SetSailStateMessage } from "../messages/clientMessages.js";
import type { BoatLandImpactMessage } from "../messages/serverMessages.js";
import type { SailState } from "../naval/sailing.js";
import { clamp } from "../simulation/movement.js";
const plain = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const axis = (v: unknown): v is -1 | 0 | 1 => v === -1 || v === 0 || v === 1;
export function validateNavalSettings(v: unknown): NavalRoomSettings {
  const o = plain(v) ? v : {};
  const number = (
    value: unknown,
    fallback: number,
    min: number,
    max: number,
  ) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : fallback;
  return {
    mapSize: number(o.mapSize, DEFAULT_MAP_SIZE, MIN_MAP_SIZE, MAX_MAP_SIZE),
    mapPreset:
      typeof o.mapPreset === "string" ? o.mapPreset.slice(0, 32) : undefined,
    seaState:
      typeof o.seaState === "string" ? o.seaState.slice(0, 32) : undefined,
    windPreset:
      typeof o.windPreset === "string" ? o.windPreset.slice(0, 32) : undefined,
    windDirectionMode:
      o.windDirectionMode === "slow_shifting"
        ? "slow_shifting"
        : o.windDirectionMode === "fixed"
          ? "fixed"
          : undefined,
    turbulence: number(o.turbulence, 0.45, 0, 1),
    islandCoverage: number(
      o.islandCoverage,
      DEFAULT_ISLAND_COVERAGE,
      0.05,
      0.15,
    ),
    maxPlayers: Math.round(number(o.maxPlayers, 8, 2, 8)),
    mapSeed: typeof o.mapSeed === "string" ? o.mapSeed.slice(0, 32) : undefined,
    playgroundRules: {
      playerDamageEnabled:
        o.playgroundRules &&
        plain(o.playgroundRules) &&
        o.playgroundRules.playerDamageEnabled === true
          ? true
          : DEFAULT_PLAYGROUND_RULES.playerDamageEnabled,
      boatCollisionEnabled:
        o.playgroundRules &&
        plain(o.playgroundRules) &&
        o.playgroundRules.boatCollisionEnabled === false
          ? false
          : DEFAULT_PLAYGROUND_RULES.boatCollisionEnabled,
      environmentalTargetsEnabled:
        o.playgroundRules &&
        plain(o.playgroundRules) &&
        o.playgroundRules.environmentalTargetsEnabled === false
          ? false
          : DEFAULT_PLAYGROUND_RULES.environmentalTargetsEnabled,
      automaticRespawnEnabled:
        o.playgroundRules &&
        plain(o.playgroundRules) &&
        o.playgroundRules.automaticRespawnEnabled === false
          ? false
          : DEFAULT_PLAYGROUND_RULES.automaticRespawnEnabled,
    },
  };
}
export function validateBoatInput(
  v: unknown,
  last: number,
): BoatInputMessage | null {
  if (
    !plain(v) ||
    !Number.isInteger(v.sequence) ||
    (v.sequence as number) <= last ||
    !axis(v.throttle) ||
    !axis(v.steering)
  )
    return null;
  return {
    sequence: v.sequence as number,
    throttle: v.throttle,
    steering: v.steering,
  };
}
export function validateWeaponAim(
  v: unknown,
  last: number,
  mapSize: number,
): WeaponAimInput | null {
  if (
    !plain(v) ||
    !Number.isInteger(v.inputSequence) ||
    (v.inputSequence as number) <= last ||
    !Number.isFinite(v.aimX) ||
    !Number.isFinite(v.aimY) ||
    !Number.isFinite(v.aimZ)
  )
    return null;
  const half = mapSize / 2;
  return {
    inputSequence: v.inputSequence as number,
    aimX: clamp(v.aimX as number, -half, half),
    aimY: clamp(v.aimY as number, -20, 100),
    aimZ: clamp(v.aimZ as number, -half, half),
  };
}
export function validateTrigger(
  v: unknown,
): WeaponTriggerStartMessage | WeaponTriggerReleaseMessage | null {
  return plain(v) &&
    v.weaponSlot === "PRIMARY" &&
    Number.isSafeInteger(v.clientShotSequence) &&
    (v.clientShotSequence as number) >= 0
    ? {
        weaponSlot: "PRIMARY",
        clientShotSequence: v.clientShotSequence as number,
      }
    : null;
}
export function validateAmmo(v: unknown): "STANDARD" | "EXPLOSIVE" | null {
  return plain(v) && (v.ammoId === "STANDARD" || v.ammoId === "EXPLOSIVE")
    ? v.ammoId
    : null;
}
export function validateSailState(
  v: unknown,
  lastSequence: number,
): SetSailStateMessage | null {
  if (
    !plain(v) ||
    !Number.isSafeInteger(v.inputSequence) ||
    (v.inputSequence as number) <= lastSequence ||
    !["FURLED", "HALF", "FULL"].includes(String(v.sailState))
  )
    return null;
  return {
    sailState: v.sailState as SailState,
    inputSequence: v.inputSequence as number,
  };
}

export function validateBoatLandImpact(
  v: unknown,
): BoatLandImpactMessage | null {
  if (
    !plain(v) ||
    typeof v.boatId !== "string" ||
    !v.boatId ||
    ![v.x, v.y, v.z, v.impactSpeed, v.damage, v.normalX, v.normalZ].every(
      (value) => typeof value === "number" && Number.isFinite(value),
    ) ||
    (v.impactSpeed as number) < 0 ||
    (v.damage as number) < 0
  )
    return null;
  return {
    boatId: v.boatId,
    x: v.x as number,
    y: v.y as number,
    z: v.z as number,
    impactSpeed: v.impactSpeed as number,
    damage: v.damage as number,
    normalX: v.normalX as number,
    normalZ: v.normalZ as number,
  };
}
