export const POWERUP_KINDS = [
  "SPEED",
  "FIRE_RATE",
  "DAMAGE",
  "HEALTH",
  "MAX_AMMO",
  "INSTA_KILL",
] as const;

export type PowerupKind = (typeof POWERUP_KINDS)[number];

export const POWERUP_DEFINITIONS: Record<
  PowerupKind,
  {
    durationSeconds: number;
    speedMultiplier?: number;
    reloadMultiplier?: number;
    damageMultiplier?: number;
    healthAmount?: number;
  }
> = {
  SPEED: { durationSeconds: 12, speedMultiplier: 1.5 },
  FIRE_RATE: { durationSeconds: 12, reloadMultiplier: 0.5 },
  DAMAGE: { durationSeconds: 12, damageMultiplier: 1.8 },
  HEALTH: { durationSeconds: 0, healthAmount: 35 },
  MAX_AMMO: { durationSeconds: 0 },
  INSTA_KILL: { durationSeconds: 10 },
};
