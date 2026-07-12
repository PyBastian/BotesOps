# Configuration

The server loads configuration once at startup and keeps the validated result immutable:

```text
config/default.yaml
  -> config/{development|production|test}.yaml
  -> explicit deployment environment variables
  -> validated room overrides
```

Environment files contain overrides only. `default.yaml` is the complete baseline. YAML contains no passwords, API keys, publisher keys, signing keys, admin tokens, or session secrets.

## Commands

```bash
pnpm config:validate  # validates default + development + production + test
pnpm config:print     # prints merged config with deployment origins redacted
pnpm config:public    # prints the browser-safe response and checksum
```

The server logs a short validated summary and refuses to start when schema or cross-field validation fails.

## Environment variables

Only these explicit mappings are accepted:

| Variable             | Configuration path          | Type                 |
| -------------------- | --------------------------- | -------------------- |
| `PORT`               | `server.port`               | number               |
| `HOST`               | `server.host`               | string               |
| `LOG_LEVEL`          | `logging.level`             | enum                 |
| `METRICS_ENABLED`    | `server.metrics_enabled`    | boolean              |
| `PLAYGROUND_ENABLED` | `server.playground_enabled` | boolean              |
| `MONITORING_ENABLED` | `server.monitoring_enabled` | boolean              |
| `STEAM_APP_ID`       | `integrations.steam_app_id` | number               |
| `ALLOWED_ORIGINS`    | `security.allowed_origins`  | comma-separated list |
| `CLIENT_DIST`        | `server.client_dist`        | string               |

Boolean values must be the literal strings `true` or `false`; `false` is never treated as truthy. Secrets must come from the deployment environment or a secret manager and must not be logged.

## Rooms and authority

Rooms can override only the paths listed in `room_settings.allowed_overrides`: map preset/size, sea-state preset, wind preset/direction mode, island coverage, room capacity, and playground rules. Private server, security, logging, protocol, rate-limit, asset, projectile-limit, and anti-cheat settings are not room controls. Invalid paths are rejected; numeric map and coverage values are bounded by their configured limits.

Each room receives a frozen resolved snapshot. Presets are resolved at room creation, including `map.size`, island coverage, sea-state turbulence, wave multipliers, seed, player capacity, and playground flags. Existing rooms never observe a later YAML change.

The browser receives `GET /api/config/public` with a deterministic SHA-256 checksum. It contains gameplay/rendering definitions needed for prediction and presentation, but not security, logging, test, monitoring, or server settings. The authoritative server still validates every input.

## Gameplay tuning

- Change default damage under `playground.player_damage_enabled` and damage limits under `damage`. Player damage is disabled by default; impacts and target statistics still work while disabled.
- Change map presets under `map.presets`, then select one with `map.preset` or the allowed room `mapPreset` override.
- Change sea-state presets under `ocean.sea_states`; select one with `ocean.sea_state` or the allowed room `seaState` override.
- Tune deterministic wind under `wind.presets`, `wind.base_direction_deg`, and `wind.seed`; select a room preset with `windPreset` and choose `fixed` or `slow_shifting` through `windDirectionMode`.
- Tune the arcade sailing model under `sailing` and rowing baseline under `rowing`. The server owns wind sampling, sail transition timing, force application, crosswind drift, yaw/roll torque, and the soft speed limit; the client receives the same public definitions for prediction.
- Sail controls are `Q` to furl one step, `E` to deploy one step, and `WASD`/arrow keys remain throttle and steering. The HUD exposes current/target state, deployment, wind angle, gust multiplier, rowing force, sail force, and crosswind drift.
- Sail cosmetics live under `customization.sail` and are sanitized server-side with hull/weapon selections. Public config exposes colors, patterns, emblems, and rope colors to the workshop and preview.
- Change target FPS under `rendering.target_fps` and the visual quality levels under `rendering.quality_presets`. The client uses `requestAnimationFrame`; dynamic quality changes visual settings only and never physics or network rates.
- The always-visible performance overlay is configured under `rendering.performance_overlay`; it reports smoothed FPS, frame time, and the existing RTT probe without affecting the detailed F3 diagnostics panel.
- Island impact damage is configured under `collisions.island_damage`. It is server-authoritative, thresholded, capped, and independently cooldown-limited from visual collision events.

## Adding definitions

Add a validated object under `boats.definitions`, `weapons.definitions`, or `ammunition.definitions`, set its enabled flag, and update compatible IDs/defaults as needed. Weapon trigger modes have required fields: charge-release requires charge bounds, automatic requires `rounds_per_second`, and continuous requires `continuous_effect_id`. Run `pnpm config:validate`, then the simulation tests.

## Restart and hot reload

The current production path intentionally loads once and does not watch YAML. Gameplay changes require a restart for the server baseline and new rooms for room snapshots. Visual-only development hot reload can be added around `rendering`, `camera`, `audio`, `ui`, `ocean.visual`, and `diagnostics`; authoritative active-room values must remain immutable.
