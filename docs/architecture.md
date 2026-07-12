# BoatOps architecture

BoatOps is a server-authoritative naval arena. The browser renders the current room state and predicts only the local boat between server updates. Pure simulation, ocean sampling, schemas, validation, and message contracts live in `packages/protocol`; validated YAML configuration and the browser-safe projection live in `packages/config`.

## Runtime flow

```text
main.ts
  -> App
     -> LobbyView / RoomStagingView
     -> RoomConnection / Colyseus room
     -> GameSession
        -> WorldRenderer + CameraController + EntityManager
        -> BoatInputManager + BoatPrediction
        -> GameLoop
        -> GameHud + MinimapView + overlays
```

Gameplay startup is explicit: mount the root, create the renderer and scene, attach state listeners and UI, then start one frame loop. Required visual assets are non-blocking because entities have procedural boat/cannon fallbacks; optional environment decoration loads after the first playable scene.

`GameSession` uses a transactional `initialize()`/`start()` lifecycle. `initialize()` may build resources and subscriptions but never starts animation; `start()` waits for the renderer’s first successful frame before completing. The app assigns the session only after both phases succeed and disposes the local instance on failure.

## Lifecycle

`GameSession.dispose()` disables input, cancels weapon state, stops the loop, removes room/input listeners, disposes UI/audio/render resources, and removes the canvas. `GameLoop` is idempotent and stops itself when a frame update throws. `WorldRenderer` observes its container size and disconnects that observer during disposal. `App` owns room leave/reconnect handling and replaces the gameplay root when returning to the menu.

## System boundaries

- Server simulation owns movement, sailing, wind, buoyancy, projectiles, damage, collisions, health, and respawn.
- Client input owns browser events and produces validated protocol messages.
- Prediction replays local boat input and reconciles to authoritative state.
- Renderer owns Three.js resources and reflects room/prediction state; it does not own authority.
- UI reads stable room/player values through `GameSession`; it does not mutate Three.js objects directly.
- Networking failure is handled as a connection state and must not block local scene construction unless the room is unavailable.
- `PerformanceMonitor` owns smoothed frame metrics; `PerformanceOverlay` throttles DOM writes and reuses the existing `NetworkDiagnostics` RTT.

## Safe extension points

Add authoritative gameplay rules to `packages/protocol` and the server room/simulation, expose tunable values through `config/default.yaml`, add their public projection only when the client needs it, then connect rendering/UI through `GameSession`. Keep new browser event listeners and Three.js resources paired with disposal.
