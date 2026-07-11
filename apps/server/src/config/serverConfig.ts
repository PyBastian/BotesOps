import "dotenv/config";
import path from "node:path";
import { existsSync, watch } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadGameConfig, type GameConfig } from "@game/config";

const sourceRoot = path.resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../../..",
);
export const configRootDirectory = existsSync(
  path.join(process.cwd(), "config"),
)
  ? process.cwd()
  : sourceRoot;
export const environment =
  process.env.NODE_ENV === "production"
    ? "production"
    : process.env.NODE_ENV === "test"
      ? "test"
      : "development";

export let gameConfig: GameConfig = loadGameConfig({
  environment,
  rootDirectory: configRootDirectory,
  environmentVariables: process.env,
});

export function reloadGameConfig() {
  gameConfig = loadGameConfig({
    environment,
    rootDirectory: configRootDirectory,
    environmentVariables: process.env,
  });
  console.log(
    `Configuration reloaded for new rooms (${environment}); existing room snapshots are unchanged.`,
  );
  return gameConfig;
}

export const serverConfig = {
  ...gameConfig.server,
  environment,
  allowedOrigins: gameConfig.security.allowed_origins,
};

console.log("Configuration loaded");
console.log(`Environment: ${environment}`);
console.log(`Config version: ${gameConfig.config_version}`);
console.log(`Game version: ${gameConfig.game.version}`);
console.log(`Server tick rate: ${gameConfig.server.tick_rate_hz} Hz`);
console.log(`Patch rate: ${gameConfig.server.patch_rate_ms} ms`);
console.log(`Default map: ${gameConfig.map.preset} / ${gameConfig.map.size} m`);
console.log(`Default sea state: ${gameConfig.ocean.sea_state}`);
console.log(`Default boat: ${gameConfig.boats.default_definition_id}`);
console.log(`Default weapon: ${gameConfig.weapons.default_weapon_id}`);
console.log(
  `Player damage: ${gameConfig.playground.player_damage_enabled ? "enabled" : "disabled"}`,
);
console.log(`Graphics default: ${gameConfig.rendering.default_quality}`);

if (!gameConfig.environment.production) {
  for (const file of ["default.yaml", `${environment}.yaml`]) {
    const filePath = path.join(configRootDirectory, "config", file);
    if (existsSync(filePath))
      watch(filePath, { persistent: false }, () => {
        try {
          reloadGameConfig();
        } catch (error) {
          console.error(
            `Configuration reload rejected: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      });
  }
}
