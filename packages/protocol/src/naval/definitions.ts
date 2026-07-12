export interface NavalRoomSettings {
  mapSize?: number;
  mapPreset?: string;
  seaState?: string;
  turbulence?: number;
  islandCoverage?: number;
  maxPlayers?: number;
  mapSeed?: string;
  windPreset?: string;
  windDirectionMode?: "fixed" | "slow_shifting";
  playgroundRules?: PlaygroundRules;
}
export interface PlaygroundRules {
  playerDamageEnabled: boolean;
  boatCollisionEnabled: boolean;
  environmentalTargetsEnabled: boolean;
  automaticRespawnEnabled: boolean;
}
export const DEFAULT_PLAYGROUND_RULES: PlaygroundRules = {
  playerDamageEnabled: false,
  boatCollisionEnabled: true,
  environmentalTargetsEnabled: true,
  automaticRespawnEnabled: true,
};
export interface BoatBuoyancyDefinition {
  samplePoints: ReadonlyArray<{
    x: number;
    y: number;
    z: number;
    strength: number;
  }>;
  buoyancySpring: number;
  buoyancyDamping: number;
  rotationalSpring: number;
  rotationalDamping: number;
  maximumPitch: number;
  maximumRoll: number;
  waterDrag: number;
  submergedDragMultiplier: number;
}
export interface ArcadeBoatAssist {
  autoStability: number;
  steeringRecovery: number;
  maximumWaveImpulse: number;
  maximumAngularVelocity: number;
  minimumControlAuthority: number;
}
export interface BoatHandlingDefinition {
  mass: number;
  forwardAcceleration: number;
  reverseAcceleration: number;
  maximumForwardSpeed: number;
  maximumReverseSpeed: number;
  forwardDrag: number;
  lateralDrag: number;
  angularDrag: number;
  minimumSteeringAuthority: number;
  maximumSteeringAuthority: number;
  steeringReferenceSpeed: number;
  waveDriftMultiplier: number;
  waveYawMultiplier: number;
  shallowWaterDragMultiplier: number;
  shorelineBounce: number;
  buoyancy: BoatBuoyancyDefinition;
  assist: ArcadeBoatAssist;
}
export interface BoatDefinition {
  id: string;
  displayName: string;
  maxHealth: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  acceleration: number;
  reverseAcceleration: number;
  drag: number;
  turnRate: number;
  lateralResistance: number;
  turbulenceResistance: number;
  length: number;
  width: number;
  massClass: number;
  handling: BoatHandlingDefinition;
  sailing: BoatSailingDefinition;
}
export const BOATS = {
  BALANCED_SKIF: {
    id: "BALANCED_SKIF",
    displayName: "Balanced Skiff",
    maxHealth: 100,
    maxForwardSpeed: 15,
    maxReverseSpeed: 5,
    acceleration: 8,
    reverseAcceleration: 5,
    drag: 1.5,
    turnRate: 1.65,
    lateralResistance: 4,
    turbulenceResistance: 0.55,
    length: 4,
    width: 1.8,
    massClass: 1,
    handling: {
      mass: 1,
      forwardAcceleration: 8,
      reverseAcceleration: 4.2,
      maximumForwardSpeed: 15,
      maximumReverseSpeed: 6.5,
      forwardDrag: 1.35,
      lateralDrag: 3.8,
      angularDrag: 2.2,
      minimumSteeringAuthority: 0.16,
      maximumSteeringAuthority: 1,
      steeringReferenceSpeed: 7,
      waveDriftMultiplier: 0.32,
      waveYawMultiplier: 0.3,
      shallowWaterDragMultiplier: 1.8,
      shorelineBounce: 0.24,
      buoyancy: {
        samplePoints: [
          { x: -0.62, y: -0.6, z: 1.2, strength: 0.9 },
          { x: 0.62, y: -0.6, z: 1.2, strength: 0.9 },
          { x: -0.62, y: -0.6, z: 0, strength: 1 },
          { x: 0.62, y: -0.6, z: 0, strength: 1 },
          { x: -0.55, y: -0.6, z: -1.2, strength: 0.9 },
          { x: 0.55, y: -0.6, z: -1.2, strength: 0.9 },
          { x: 0, y: -0.6, z: 0, strength: 1 },
        ],
        buoyancySpring: 24,
        buoyancyDamping: 5.2,
        rotationalSpring: 8,
        rotationalDamping: 3.6,
        maximumPitch: (25 * Math.PI) / 180,
        maximumRoll: (30 * Math.PI) / 180,
        waterDrag: 1,
        submergedDragMultiplier: 1.35,
      },
      assist: {
        autoStability: 0.55,
        steeringRecovery: 0.35,
        maximumWaveImpulse: 2.8,
        maximumAngularVelocity: 1.65,
        minimumControlAuthority: 0.12,
      },
    },
    sailing: {
      supportsSail: true,
      sailPower: 1,
      sailArea: 1,
      crosswindResistance: 0.75,
      windRollResistance: 0.75,
      rowingPowerMultiplier: 1,
      sailingSpeedMultiplier: 1,
      mastHeight: 4.4,
      sailVisualDefinitionId: "standard_sloop",
    },
  },
} as const;
export interface ProjectileDefinition {
  id: string;
  displayName: string;
  behavior: "BALLISTIC" | "EXPLOSIVE";
  radius: number;
  gravityScale: number;
  drag: number;
  baseDamage: number;
  splashRadius: number;
  splashDamage: number;
  lifetimeSeconds: number;
  reloadSeconds: number;
}
export const PROJECTILES = {
  STANDARD: {
    id: "STANDARD",
    displayName: "Standard",
    behavior: "BALLISTIC",
    radius: 0.25,
    gravityScale: 1,
    drag: 0.015,
    baseDamage: 34,
    splashRadius: 2,
    splashDamage: 8,
    lifetimeSeconds: 8,
    reloadSeconds: 1.25,
  },
  EXPLOSIVE: {
    id: "EXPLOSIVE",
    displayName: "Explosive",
    behavior: "EXPLOSIVE",
    radius: 0.32,
    gravityScale: 1.05,
    drag: 0.018,
    baseDamage: 22,
    splashRadius: 7,
    splashDamage: 30,
    lifetimeSeconds: 8,
    reloadSeconds: 1.6,
  },
} as const;
export type AmmoId = keyof typeof PROJECTILES;
export type WeaponTriggerMode =
  | "CHARGE_RELEASE"
  | "SEMI_AUTOMATIC"
  | "AUTOMATIC"
  | "CONTINUOUS"
  | "PRESS_RELEASE_ACTION";
export interface WeaponDefinition {
  id: string;
  displayName: string;
  category: "CANNON" | "MACHINE_GUN" | "FLAMETHROWER" | "GRAPPLING_HOOK";
  triggerMode: WeaponTriggerMode;
  fireCooldownSeconds: number;
  minimumChargeSeconds: number;
  maximumChargeSeconds: number;
  minimumPower: number;
  maximumPower: number;
  yawSpeed: number;
  pitchSpeed: number;
  minimumPitch: number;
  maximumPitch: number;
  minimumRelativeYaw: number;
  maximumRelativeYaw: number;
  minimumMuzzleSpeed: number;
  maximumMuzzleSpeed: number;
}
export const BASIC_CANNON: WeaponDefinition = {
  id: "BASIC_CANNON",
  displayName: "Deck cannon",
  category: "CANNON",
  triggerMode: "CHARGE_RELEASE",
  fireCooldownSeconds: 1.25,
  minimumChargeSeconds: 0.1,
  maximumChargeSeconds: 1.8,
  minimumPower: 0.35,
  maximumPower: 1,
  minimumMuzzleSpeed: 18,
  maximumMuzzleSpeed: 45,
  minimumPitch: (5 * Math.PI) / 180,
  maximumPitch: (70 * Math.PI) / 180,
  minimumRelativeYaw: (-160 * Math.PI) / 180,
  maximumRelativeYaw: (160 * Math.PI) / 180,
  yawSpeed: 2.8,
  pitchSpeed: 1.8,
};
export const WEAPONS = { BASIC_CANNON } as const;
import type { BoatSailingDefinition } from "./sailing.js";
