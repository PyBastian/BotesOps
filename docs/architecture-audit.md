# BoatOps architecture audit

This audit records the implementation after the gameplay repair and hardening pass. Startup, teardown, dependency, and server-boundary fixes described below are complete; the remaining items are maintainability and performance follow-ups.

## Current application flow

1. `apps/client/src/main.ts` imports the global stylesheet, finds `#app`, and starts `App`.
2. `App.start()` loads `/api/config/public`, falls back to client defaults in development, restores a reconnection token when present, and otherwise shows `LobbyView`.
3. `LobbyView` owns menu presentation, profile/customization settings, and create/join callbacks.
4. `App.connect()` creates or joins a Colyseus `world` room through `RoomConnection`, then mounts `RoomStagingView`.
5. Staging waits for the initial island state and calls `App.enter()` when the captain starts.
6. `App.enter()` disposes staging, clears the root, loads `GameSession`, and registers room reconnect/error/leave callbacks inside a recoverable startup boundary.
7. `GameSession` constructs `WorldRenderer`, input, HUD, minimap, overlays, audio, and debug UI; attaches Colyseus state listeners; and starts `GameLoop`.
8. `WorldRenderer` creates the Three.js renderer, camera, scene, ocean, terrain, atmosphere, lighting, effect pools, and resize listener. Required visual model loading is asynchronous and optional decorations are deferred.

## Current scene initialization flow

`GameSession` -> `WorldRenderer` -> `WebGLRenderer` -> camera/scene -> `OceanRenderer` -> procedural terrain -> atmosphere/lighting -> aim/effect buffers -> required cannon asset promise -> deferred island decoration. The map scene is added directly to `WorldRenderer.scene`; player entities are added later from room state callbacks.

The renderer is mounted with `container.prepend(renderer.domElement)`, then `resize()` uses the container's current `clientWidth` and `clientHeight`. The first frame is scheduled by `GameLoop` after session initialization and is awaited before gameplay is considered ready.

## Current game-loop flow

`requestAnimationFrame` calls `GameSession.update(dt)` with a 100 ms delta cap. The update samples input, sends boat/aim/network probes, applies local prediction, updates HUD/minimap/camera/entity state, and finally calls `WorldRenderer.render()`. Rendering updates quality, entities, ocean, wake, clouds, effects, and the Three.js scene.

There is one loop per `GameSession`. `GameLoop` tracks its running state, cancels the active frame, and refuses to schedule another frame after stopping.

## Remaining architectural problems

- `GameSession` is a large orchestration class combining room subscriptions, network protocol, prediction, input, camera, HUD, audio, minimap, diagnostics, and renderer updates.
- `WorldRenderer` is a large renderer/world builder combining bootstrap, terrain generation, atmosphere, asset loading, effects, quality management, resize, and disposal.
- The browser smoke test covers map entry, canvas size, first rendered frame, and re-entry, and direct server tests cover authentication, firing, input progression, and respawn.
- The initial client entry chunk is code-split; the deferred Three.js/ocean chunk remains large and headless gameplay remains GPU-bound. Profile the renderer before changing visual defaults.

## Circular dependencies

No direct TypeScript import cycle was found in the main client path. The dependency graph is broad rather than circular: `GameSession` imports most gameplay-facing services, while `WorldRenderer` imports entity, ocean, asset, terrain, and camera modules. Room callbacks close over the session and renderer, which creates lifecycle coupling without an import cycle.

## Oversized files and components

- `apps/client/src/rendering/WorldRenderer.ts` is the largest client component and owns multiple unrelated renderer responsibilities.
- `apps/client/src/game/GameSession.ts` is the main runtime coordinator and contains most client-side gameplay behavior.
- `apps/client/src/styles/main.css` contains menu, staging, HUD, minimap, loading, customization, and responsive styles in one file.
- `apps/server/src/naval/NavalSimulation.ts` and `apps/server/src/rooms/WorldRoom.ts` are large authoritative simulation/room files, but are outside the black-screen repair boundary.

## Duplicated systems, dead code, and wrappers

- `apps/client/src/game/GameClient.ts` only re-exports `GameSession` and is a compatibility wrapper.
- `apps/client/src/input/InputManager.ts` is a separate generic pointer helper while the active naval path uses `BoatInputManager`; it is not on the gameplay path.
- `MenuScene` and `CustomizationPreviewRenderer` each own their own renderer loop, resize, and disposal lifecycle. This is valid for separate previews but duplicates lifecycle mechanics.
- The renderer keeps procedural fallbacks and asset metadata for required boat/cannon models; these are intentional safety paths, not dead code.
- Optional decoration loading is intentionally separate from required map entry and should remain non-blocking.

## Fragile global state and hidden side effects

- `window` resize, wheel, keyboard, pointer, visibility, and room callbacks are registered from constructors and require exact disposal.
- `GameSession` sends network messages directly from its frame update, coupling simulation/render cadence to connection availability.
- `WorldRenderer` mutates the DOM by prepending/removing its canvas and owns global resize listeners.
- `App` owns room lifecycle and UI replacement through `replaceChildren()`, while `GameSession` owns runtime overlays appended to the same root.

## Initialization-order problems

- `WorldRenderer` construction, including procedural world building and `WebGLRenderer` creation, is synchronous after the gameplay chunk loads inside `App.enter()`.
- The render loop starts before required assets finish loading. This is intentional because procedural fallbacks keep the scene playable; optional decoration failures remain non-blocking.
- Entity creation depends on room state callbacks and can occur after the first frame.
- Networking is established before local rendering because gameplay requires a room, but rendering should not be blocked by optional reconnect/diagnostic traffic.
- A zero-sized container is ignored during resize and rejected during renderer initialization.

## Resource lifecycle problems

- Most client systems have idempotent `dispose()` paths, and startup failures render a recoverable error view.
- Asset promises can settle after renderer disposal; `WorldRenderer` guards model assignment and keeps optional decoration loading non-blocking.
- Reconnection storage is treated as untrusted browser state, validated before use, and handled as best-effort when storage is blocked or full.

## Server boundary and dependency hardening

- Express applies baseline content, framing, referrer, and permissions headers to every response; CORS responses vary by origin.
- API failures return bounded JSON errors, health checks are non-cacheable, and public configuration requests have a client-side timeout.
- The Docker deployment keeps the game server on the private Compose network; Nginx proxies API, matchmaking, and room WebSocket traffic while serving static assets directly.
- Vite, YAML, esbuild, and UUID are pinned to patched versions through workspace dependencies and overrides.
- One low-severity `elliptic` advisory remains transitively supplied by `@colyseus/auth`/`grant`; the upstream audit reports no patched version, so it is monitored rather than replaced with an incompatible fork.

## Networking coupled to rendering

`GameSession` receives room state, sends inputs, runs prediction, updates entities, and renders in one coordinator. This is acceptable for the current vertical slice, but optional network diagnostics and ambient audio should not be able to prevent rendering. Reconnection is handled by the same object as the renderer and input lifecycle.

## UI coupled to game simulation

HUD, minimap, overlays, audio, and debug updates are called from the same `GameSession.update()` method as input, prediction, network sends, and rendering. The simulation itself is pure/server-owned in `packages/protocol`, which is a stable boundary worth preserving.

## Configuration spread

Authoritative defaults are centralized in `config/default.yaml` and validated by `@game/config`; the browser receives a public projection. The client still has small fallback values in `WorldRenderer`, `CameraController`, and `GameSession`, which are reasonable for offline construction but can drift from YAML. No new configuration system should be introduced for this repair.

## Stable areas to leave untouched

- `packages/protocol` pure naval/ocean math and message validation.
- `packages/config` YAML merge, schema validation, and public projection.
- Existing lobby/staging/customization visual direction and asset catalog.
- Server-authoritative room and naval simulation behavior.
- Existing renderer terrain, ocean, atmosphere, boat, combat, sail, and HUD features unless a startup/lifecycle fix requires a small change.

## Recommended target architecture

Keep the current practical module layout and make the boundaries explicit:

```text
App
  -> Lobby / Staging
  -> GameSession (runtime coordinator)
       -> GameRuntimeError boundary
       -> WorldRenderer (scene/render lifecycle)
       -> GameLoop (single frame lifecycle)
       -> input + prediction + room subscriptions
       -> HUD / minimap / overlays
```

The next migration should split `WorldRenderer` and `GameSession` by responsibility only when profiling or feature work requires it, preserving public behavior after each change.

## Safe migration order

1. Keep formatting, static checks, unit tests, build, asset validation, and the browser smoke test green in CI.
2. Profile renderer costs and record a repeatable performance budget on a representative GPU runner.
3. Keep the server room-flow coverage for join, authoritative firing, input progression, and respawn close to the authoritative room code.
4. Only then split oversized renderer/session code, one responsibility at a time, preserving public behavior after each change.
