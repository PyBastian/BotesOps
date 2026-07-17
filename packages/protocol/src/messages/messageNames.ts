export const CLIENT_MESSAGE = {
  INPUT: "input",
  PING_WORLD: "ping-world",
  LATENCY_PROBE: "latency-probe",
} as const;
export const SERVER_MESSAGE = {
  WORLD_PING: "world-ping",
  LATENCY_REPLY: "latency-reply",
} as const;
export const NAVAL_CLIENT_MESSAGE = {
  BOAT_INPUT: "naval:boat-input",
  WEAPON_AIM: "naval:weapon-aim",
  TRIGGER_START: "naval:trigger-start",
  TRIGGER_RELEASE: "naval:trigger-release",
  TRIGGER_CANCEL: "naval:trigger-cancel",
  SELECT_AMMO: "naval:select-ammo",
  RECOVER_BOAT: "naval:recover-boat",
  SET_SAIL_STATE: "naval:set-sail-state",
  REQUEST_REMATCH: "naval:request-rematch",
} as const;
export const NAVAL_SERVER_MESSAGE = {
  LOADOUT_SANITIZED: "naval:loadout-sanitized",
  SHOT_ACCEPTED: "naval:shot-accepted",
  SHOT_REJECTED: "naval:shot-rejected",
  WATER_IMPACT: "naval:water-impact",
  LAND_IMPACT: "naval:land-impact",
  BOAT_LAND_IMPACT: "naval:boat-land-impact",
  EXPLOSION: "naval:explosion",
  BOAT_DAMAGED: "naval:boat-damaged",
  BOAT_DESTROYED: "naval:boat-destroyed",
  BOAT_RESPAWNED: "naval:boat-respawned",
  TARGET_HIT: "naval:target-hit",
  POWERUP_COLLECTED: "naval:powerup-collected",
} as const;
