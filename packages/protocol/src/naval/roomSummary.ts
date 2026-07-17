export type MatchState = "WAITING" | "COUNTDOWN" | "PLAYING" | "ENDING";

export interface RoomPublicSummary {
  roomCode: string;
  playerCount: number;
  maxPlayers: number;
  mapSize: number;
  turbulencePreset: string;
  islandCoverage: number;
  allowedBoatIds: string[];
  allowedWeaponIds: string[];
  allowedAmmunitionIds: string[];
  matchState: MatchState;
  joinable: boolean;
}

export interface PublicRoomRuntimeConfig {
  mapSize: number;
  mapPreset: string;
  seaState: string;
  oceanSeed: number;
  islandCoverage: number;
  maximumPlayers: number;
  playerDamageEnabled: boolean;
  boatCollisionEnabled: boolean;
  environmentalTargetsEnabled: boolean;
  serverTickRateHz: number;
  serverPatchRateMs: number;
}
