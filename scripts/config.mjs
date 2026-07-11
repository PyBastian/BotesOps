import {
  loadGameConfig,
  createPublicConfigResponse,
} from "../packages/config/dist/index.js";

const command = process.argv[2] ?? "validate";
const environments = ["development", "production", "test"];

function load(environment) {
  return loadGameConfig({
    environment,
    rootDirectory: process.cwd(),
    environmentVariables: {},
  });
}

if (command === "validate") {
  for (const environment of environments) {
    const config = load(environment);
    console.log(
      `Validated ${environment}: ${config.game.version}, ${config.server.tick_rate_hz} Hz`,
    );
  }
} else if (command === "print") {
  const config = structuredClone(
    load(process.env.NODE_ENV === "production" ? "production" : "development"),
  );
  config.security.allowed_origins = ["[redacted]"];
  console.log(JSON.stringify(config, null, 2));
} else if (command === "public") {
  console.log(
    JSON.stringify(
      createPublicConfigResponse(
        load(
          process.env.NODE_ENV === "production" ? "production" : "development",
        ),
      ),
      null,
      2,
    ),
  );
} else {
  throw new Error(`Unknown config command: ${command}`);
}
