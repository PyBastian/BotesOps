import server from "./app.config.js";
import { serverConfig } from "./config/serverConfig.js";
await server.listen(serverConfig.port, "0.0.0.0");
console.log(
  `Game server listening on http://${serverConfig.host}:${serverConfig.port}`,
);
