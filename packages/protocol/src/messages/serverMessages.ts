export interface WorldPingEvent {
  playerId: string;
  x: number;
  z: number;
  serverTick: number;
}
export interface LatencyReplyMessage {
  nonce: number;
}
export interface LoadoutSanitizedMessage {
  changed: boolean;
  loadout: import("../naval/loadout.js").PlayerLoadoutSelection;
}
export interface ShotAcceptedMessage {
  ownerSessionId: string;
  clientShotSequence: number;
  serverProjectileId: string;
  originX: number;
  originY: number;
  originZ: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  authoritativePower: number;
}
export interface ShotRejectedMessage {
  clientShotSequence: number;
  reason: string;
  penaltySeconds?: number;
}
export interface BoatLandImpactMessage {
  boatId: string;
  x: number;
  y: number;
  z: number;
  impactSpeed: number;
  damage: number;
  normalX: number;
  normalZ: number;
}
export interface PowerupCollectedMessage {
  playerId: string;
  powerupId: import("../naval/powerups.js").PowerupKind;
  durationSeconds: number;
}
