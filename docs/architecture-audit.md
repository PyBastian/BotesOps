# BoatOps architecture audit

This audit records the current implementation before the gameplay repair. It is intentionally based on the existing code and keeps the scope of the migration narrow: repair the map-entry lifecycle first, then simplify only the code that is directly involved.

## Current application flow

1. `apps/client/src/main.ts` imports the global stylesheet, finds `#app`, and starts `App`.
2. `App.start()` loads `/api/config/public`, falls back to client defaults in development, restores a reconnection token when present, and otherwise shows `LobbyView`.
3. `LobbyView` owns menu presentation, profile/customization settings, and create/join callbacks.
4. `App.connect()` creates or joins a Colyseus `world` room through `RoomConnection`, then mounts `RoomStagingView`.
5. Staging waits for the initial island state and calls `App.enter()` when the captain starts.
6. `App.enter()` disposes staging, clears the root, constructs `GameSession`, and registers room reconnect/error/leave callbacks.
7. `GameSession` constructs `WorldRenderer`, input, HUD, minimap, overlays, audio, and debug UI; attaches Colyseus state listeners; and starts `GameLoop`.
8. `WorldRenderer` creates the Three.js renderer, camera, scene, ocean, terrain, atmosphere, lighting, effect pools, and resize listener. Required visual model loading is asynchronous and optional decorations are deferred.

## Current scene initialization flow

`GameSession` -> `WorldRenderer` -> `WebGLRenderer` -> camera/scene -> `OceanRenderer` -> procedural terrain -> atmosphere/lighting -> aim/effect buffers -> required cannon asset promise -> deferred island decoration. The map scene is added directly to `WorldRenderer.scene`; player entities are added later from room state callbacks.

The renderer is mounted with `container.prepend(renderer.domElement)`, then `resize()` uses the container's current `clientWidth` and `clientHeight`. The first frame is scheduled by `GameLoop` from the `GameSession` constructor.

## Current game-loop flow

`requestAnimationFrame` calls `GameSession.update(dt)` with a 100 ms delta cap. The update samples input, sends boat/aim/network probes, applies local prediction, updates HUD/minimap/camera/entity state, and finally calls `WorldRenderer.render()`. Rendering updates quality, entities, ocean, wake, clouds, effects, and the Three.js scene.

There is one loop per `GameSession`, but `GameLoop.stop()` does not mark the loop stopped. A callback already queued before `stop()` can schedule another frame. Re-entry normally disposes the old session before creating a new one, so this is a lifecycle risk rather than the primary map-entry failure.

## Main architectural problems

- `App.enter()` has no error boundary around `GameSession` construction or startup. A synchronous WebGL/scene/resize error leaves an empty root and no error state.
- `GameSession` is a large orchestration class combining room subscriptions, network protocol, prediction, input, camera, HUD, audio, minimap, diagnostics, and renderer updates.
- `WorldRenderer` is a large renderer/world builder combining bootstrap, terrain generation, atmosphere, asset loading, effects, quality management, resize, and disposal.
- App state is mostly a discriminated union, but the `ERROR` and `CONNECTION_LOST` states are not used to render a recovery experience.
- Asset loading has a progress counter but required/optional asset failure is handled only with development console warnings. The initial promise has no error-reporting path to the UI.
- `GameLoop` has no explicit running/disposed state and can schedule after stop if a queued callback completes.
- Renderer dimensions are read once during construction and on `resize`; a zero-sized container is not diagnosed and is passed to `WebGLRenderer.setSize()`.
- The client performs no browser-level smoke test for map entry, canvas size, first rendered frame, or re-entry.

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

- `WorldRenderer` construction, including procedural world building and `WebGLRenderer` creation, is synchronous inside `App.enter()`.
- The render loop starts before required assets finish loading. This is acceptable if the renderer is usable without models, but failures are not surfaced.
- Entity creation depends on room state callbacks and can occur after the first frame.
- Networking is established before local rendering because gameplay requires a room, but rendering should not be blocked by optional reconnect/diagnostic traffic.
- A missing or zero-sized container is not validated before renderer sizing.

## Resource lifecycle problems

- Most client systems have `dispose()`, but `GameLoop` lacks an idempotent stopped state.
- `App.enter()` does not catch construction failures, so cleanup is incomplete when a constructor throws halfway through.
- Asset promises can settle after renderer disposal; `WorldRenderer` guards the model assignment but does not expose failure state.
- There is no central runtime error reporter or user-facing startup error panel.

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

The first migration should add a small renderer/session startup contract: validate the viewport, catch startup errors at the app boundary, show a styled recoverable error, and make loop disposal idempotent. Later work can split `WorldRenderer` and `GameSession` by responsibility when behavior-preserving tests exist.

## Safe migration order

1. Add the audit and capture the existing startup flow.
2. Reproduce the black screen and record the first failing subsystem/error.
3. Add startup error reporting and viewport validation without changing gameplay behavior.
4. Make the game loop and session disposal idempotent; verify leave/re-entry.
5. Add focused tests for viewport/loop/state failure paths and a browser smoke test if the existing environment supports it.
6. Only then split oversized renderer/session code, one responsibility at a time, preserving public behavior after each step.

