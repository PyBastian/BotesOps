import { MapSchema, Schema, type } from "@colyseus/schema";
import { WORLD_DEPTH, WORLD_WIDTH } from "../constants.js";
import { PlayerState } from "./PlayerState.js";
import { ArraySchema, MapSchema as SchemaMap } from "@colyseus/schema";
import {
  IslandState,
  PowerupState,
  ProjectileState,
  TargetState,
  WindStateSchema,
} from "./NavalState.js";
import type { MatchState } from "../naval/roomSummary.js";
export class WorldState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type("number") worldWidth = WORLD_WIDTH;
  @type("number") worldDepth = WORLD_DEPTH;
  @type("number") serverTick = 0;
  @type("number") simulationTime = 0;
  @type("number") mapSize = 300;
  @type("number") turbulence = 0.45;
  @type("number") islandCoverage = 0.1;
  @type("number") mapSeed = 1;
  @type("string") mapPreset = "standard";
  @type("string") seaState = "normal";
  @type("number") oceanSeed = 1;
  @type("number") maximumPlayers = 8;
  @type("number") serverTickRateHz = 30;
  @type("number") serverPatchRateMs = 50;
  @type("string") windPreset = "normal";
  @type(WindStateSchema) wind = new WindStateSchema();
  @type([IslandState]) islands = new ArraySchema<IslandState>();
  @type({ map: ProjectileState }) projectiles =
    new SchemaMap<ProjectileState>();
  @type({ map: TargetState }) targets = new SchemaMap<TargetState>();
  @type({ map: PowerupState }) powerups = new SchemaMap<PowerupState>();
  @type("boolean") playerDamageEnabled = false;
  @type("boolean") boatCollisionEnabled = true;
  @type("boolean") environmentalTargetsEnabled = true;
  @type("boolean") automaticRespawnEnabled = true;
  @type("string") matchState: MatchState = "WAITING";
  @type("number") matchCountdownEndsAt = 0;
  @type("number") matchEndsAt = 0;
  @type("string") winnerId = "";
  @type("number") matchRound = 0;
  @type("number") rematchVotes = 0;
}
