import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { defineRoom, defineServer, matchMaker } from "colyseus";
import { playground } from "@colyseus/playground";
import { WorldRoom } from "./rooms/WorldRoom.js";
import { gameConfig, serverConfig } from "./config/serverConfig.js";
import { createPublicConfigResponse } from "@game/config";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const clientDist = path.isAbsolute(serverConfig.client_dist)
  ? serverConfig.client_dist
  : path.resolve(__dirname, "../../../", serverConfig.client_dist);
const clientIndex = path.join(clientDist, "index.html");

export default defineServer({
  rooms: { world: defineRoom(WorldRoom) },
  express: (app) => {
    app.use((request, response, next) => {
      const origin = request.get("origin");
      const sameOrigin =
        origin === `${request.protocol}://${request.get("host")}`;
      if (
        origin &&
        !sameOrigin &&
        !serverConfig.allowedOrigins.includes(origin)
      ) {
        response.removeHeader("Access-Control-Allow-Origin");
        response.removeHeader("Access-Control-Allow-Credentials");
        response.removeHeader("Access-Control-Allow-Headers");
        response.removeHeader("Access-Control-Allow-Methods");
        return response.status(403).json({ error: "Origin not allowed" });
      }
      if (origin && !sameOrigin)
        response.set("Access-Control-Allow-Origin", origin);
      if (request.method === "OPTIONS") {
        response.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
        response.set(
          "Access-Control-Allow-Headers",
          "Content-Type, Authorization",
        );
        return response.sendStatus(204);
      }
      return next();
    });
    app.use(express.static(clientDist));
    app.get("/health", (_request, response) => response.json({ ok: true }));
    app.get("/api/config/public", (_request, response) => {
      const payload = createPublicConfigResponse(gameConfig);
      response.set("ETag", `"${payload.checksum}"`);
      response.set(
        "Cache-Control",
        gameConfig.environment.production ? "public, max-age=60" : "no-store",
      );
      return response.json(payload);
    });
    app.get("/api/rooms/:roomCode/summary", (request, response) => {
      const roomCode = String(request.params.roomCode).trim().toUpperCase();
      const room = matchMaker.getLocalRoomById(roomCode) as
        | WorldRoom
        | undefined;
      if (!room) return response.status(404).json({ error: "Room not found" });
      return response.json(room.publicSummary());
    });
    if (serverConfig.playground_enabled) app.use("/playground", playground());
    app.use((req, res, next) => {
      if (
        req.method === "GET" &&
        req.accepts("html") &&
        !req.path.startsWith("/_colyseus")
      ) {
        res.sendFile(clientIndex);
      } else {
        next();
      }
    });
  },
});
