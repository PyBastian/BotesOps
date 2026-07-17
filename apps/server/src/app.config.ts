import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { defineRoom, defineServer, matchMaker } from "colyseus";
import { playground } from "@colyseus/playground";
import { WorldRoom } from "./rooms/WorldRoom.js";
import { gameConfig, serverConfig } from "./config/serverConfig.js";
import { createPublicConfigResponse } from "@game/config";
import { SailAssetError } from "./assets/SailAssetStore.js";
import { sailAssetStore } from "./assets/sailAssets.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const clientDist = path.isAbsolute(serverConfig.client_dist)
  ? serverConfig.client_dist
  : path.resolve(__dirname, "../../../", serverConfig.client_dist);
const clientIndex = path.join(clientDist, "index.html");

export default defineServer({
  rooms: { world: defineRoom(WorldRoom) },
  express: (app) => {
    app.use((_request, response, next) => {
      response.set({
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      });
      next();
    });
    app.use((request, response, next) => {
      const origin = request.get("origin");
      const sameOrigin =
        origin === `${request.protocol}://${request.get("host")}`;
      if (
        origin &&
        !sameOrigin &&
        !serverConfig.allowedOrigins.includes("*") &&
        !serverConfig.allowedOrigins.includes(origin)
      ) {
        response.removeHeader("Access-Control-Allow-Origin");
        response.removeHeader("Access-Control-Allow-Credentials");
        response.removeHeader("Access-Control-Allow-Headers");
        response.removeHeader("Access-Control-Allow-Methods");
        return response.status(403).json({ error: "Origin not allowed" });
      }
      if (origin) response.vary("Origin");
      if (origin && !sameOrigin)
        response.set("Access-Control-Allow-Origin", origin);
      if (request.method === "OPTIONS") {
        response.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
        response.set(
          "Access-Control-Allow-Headers",
          "Content-Type, Authorization, X-Sail-Client-Token, X-Sail-Filename, X-Sail-Content-Hash",
        );
        return response.sendStatus(204);
      }
      return next();
    });
    app.get("/health", (_request, response) => {
      response.set("Cache-Control", "no-store");
      return response.json({ ok: true, sailAssets: sailAssetStore.stats() });
    });
    app.get("/api/config/public", (_request, response) => {
      const payload = createPublicConfigResponse(gameConfig);
      response.set("ETag", `"${payload.checksum}"`);
      response.set(
        "Cache-Control",
        gameConfig.environment.production ? "public, max-age=60" : "no-store",
      );
      return response.json(payload);
    });
    app.post(
      "/api/sail-assets",
      express.raw({
        type: () => true,
        limit: gameConfig.workshop.maximum_source_bytes,
      }),
      async (request, response) => {
        if (!gameConfig.workshop.enable_custom_sail_upload)
          return response.status(404).json({ error: "Sail uploads disabled" });
        if (!Buffer.isBuffer(request.body))
          return response
            .status(400)
            .json({ error: "The request body must be image bytes." });
        try {
          const result = await sailAssetStore.upload(
            request.body,
            request.get("content-type") ?? "",
            request.get("x-sail-client-token") ?? "",
          );
          response.set("Cache-Control", "no-store");
          return response.status(result.deduplicated ? 200 : 201).json(result);
        } catch (error) {
          if (error instanceof SailAssetError)
            return response.status(error.status).json({
              error: error.message,
              code: error.code,
            });
          throw error;
        }
      },
    );
    app.get("/api/sail-assets/:assetId", (request, response) => {
      const assetId = String(request.params.assetId).toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(assetId))
        return response.status(404).json({ error: "Sail image not found" });
      const asset = sailAssetStore.get(assetId);
      if (!asset)
        return response.status(404).json({ error: "Sail image not found" });
      response.set({
        "Cache-Control": "public, max-age=300, immutable",
        "Content-Type": asset.mimeType,
        "Content-Length": String(asset.bytes.length),
        "X-Content-Type-Options": "nosniff",
      });
      return response.send(asset.bytes);
    });
    app.use(((error, _request, response, next) => {
      const type =
        error && typeof error === "object" && "type" in error
          ? error.type
          : undefined;
      if (type === "entity.too.large")
        return response.status(413).json({
          error: "The sail image exceeds the source byte limit.",
          code: "source_too_large",
        });
      return next(error);
    }) satisfies ErrorRequestHandler);
    app.get("/api/rooms/:roomCode/summary", (request, response) => {
      const roomCode = String(request.params.roomCode).trim().toUpperCase();
      const room = matchMaker.getLocalRoomById(roomCode) as
        | WorldRoom
        | undefined;
      if (!room) return response.status(404).json({ error: "Room not found" });
      return response.json(room.publicSummary());
    });
    app.use(express.static(clientDist));
    if (serverConfig.playground_enabled) app.use("/playground", playground());
    app.use((req, res, next) => {
      if (
        req.method === "GET" &&
        req.accepts("html") &&
        !req.path.startsWith("/_colyseus") &&
        !req.path.startsWith("/api/")
      ) {
        return res.sendFile(clientIndex);
      } else {
        return next();
      }
    });
    app.use((request, response, next) => {
      if (request.path.startsWith("/api/"))
        return response.status(404).json({
          error: "API route not found",
          code: "not_found",
        });
      return next();
    });
    app.use(((error, request, response, next) => {
      if (response.headersSent) return next(error);
      console.error(
        `[BoatOps:HTTP] ${request.method} ${request.originalUrl}`,
        error instanceof Error ? error.message : error,
      );
      return response.status(500).json({
        error: "Internal server error",
        code: "internal_error",
      });
    }) satisfies ErrorRequestHandler);
  },
});
