import { ArraySchema, Schema, type } from "@colyseus/schema";
import type { PowerupKind } from "../naval/powerups.js";
export class WindStateSchema extends Schema {
  @type("number") directionX = 1;
  @type("number") directionZ = 0;
  @type("number") speed = 0;
  @type("number") gustMultiplier = 1;
  @type("number") simulationTime = 0;
}
export class IslandVertex extends Schema {
  @type("number") x = 0;
  @type("number") z = 0;
}
export class IslandState extends Schema {
  @type("string") id = "";
  @type("number") centerX = 0;
  @type("number") centerZ = 0;
  @type("number") radius = 0;
  @type("number") height = 0;
  @type([IslandVertex]) vertices = new ArraySchema<IslandVertex>();
  @type("number") shapeSeed = 0;
  @type("number") vegetationSeed = 0;
}
export class ProjectileState extends Schema {
  @type("string") id = "";
  @type("string") ownerSessionId = "";
  @type("string") definitionId = "STANDARD";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") velocityX = 0;
  @type("number") velocityY = 0;
  @type("number") velocityZ = 0;
  @type("number") spawnedAtTick = 0;
  @type("number") expiresAtTick = 0;
}
export class TargetState extends Schema {
  @type("string") id = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") health = 1;
  @type("number") respawnAt = 0;
}
export class PowerupState extends Schema {
  @type("string") id = "";
  @type("string") kind: PowerupKind = "SPEED";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
}
