export interface PlayerInputMessage {
  sequence: number;
  moveX: -1 | 0 | 1;
  moveZ: -1 | 0 | 1;
  aimX: number;
  aimZ: number;
}
export interface PingWorldMessage {
  x: number;
  z: number;
  sequence: number;
}
export interface LatencyProbeMessage {
  nonce: number;
}
export interface BoatInputMessage {
  sequence: number;
  throttle: -1 | 0 | 1;
  steering: -1 | 0 | 1;
}
export interface WeaponAimInput {
  inputSequence: number;
  aimX: number;
  aimY: number;
  aimZ: number;
}
export interface WeaponTriggerStartMessage {
  weaponSlot: string;
  clientShotSequence: number;
}
export interface WeaponTriggerReleaseMessage {
  weaponSlot: string;
  clientShotSequence: number;
}
export interface SelectAmmoMessage {
  ammoId: "STANDARD" | "EXPLOSIVE";
}
export interface SetSailStateMessage {
  sailState: import("../naval/sailing.js").SailState;
  inputSequence: number;
}
export interface ConnectionOptions {
  displayName: string;
  protocolVersion: number;
  settings?: import("../naval/definitions.js").NavalRoomSettings;
  loadout?: import("../naval/loadout.js").PlayerLoadoutSelection;
}
