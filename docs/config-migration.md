# Configuration migration report

The former authoritative tuning values were moved into `config/default.yaml` and read through `@game/config`.

| Previous source                                                                       | New path                                                     | Scope                                     | Change timing                                          |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------ |
| `packages/protocol/src/constants.ts` map/tick/projectile/respawn values               | `server`, `networking`, `map`, `projectiles`, `respawn`      | server/shared                             | restart; room values snapshot at creation              |
| `packages/protocol/src/naval/definitions.ts` boat handling                            | `boats.definitions.BALANCED_SKIF`                            | shared gameplay                           | new rooms; server restart for baseline                 |
| `packages/protocol/src/naval/definitions.ts` weapons/ammunition                       | `weapons.definitions` and `ammunition.definitions`           | shared gameplay                           | new rooms; server restart for baseline                 |
| `packages/protocol/src/ocean/waves.ts` wave tuning                                    | `ocean.physics` and `ocean.sea_states`                       | shared gameplay                           | new rooms; client uses public snapshot                 |
| `apps/server/src/naval/IslandGenerator.ts` coverage/count/spawn distances             | `islands`, `spawn`, and `map.presets`                        | server/shared                             | new rooms; server restart for baseline                 |
| `apps/server/src/naval/NavalSimulation.ts` damage/projectile/collision/respawn values | `damage`, `projectiles`, `collisions`, `respawn`             | server-only authority                     | restart; active rooms keep snapshots                   |
| `apps/client/src/ui/LobbyView.ts` sea/map defaults                                    | public `map` and `ocean` config                              | client                                    | current session                                        |
| `apps/client/src/rendering/WorldRenderer.ts` pixel ratio/quality defaults             | public `rendering.quality_presets`                           | client-only visuals                       | current session                                        |
| `apps/client/src/game/GameSession.ts` input/aim rates                                 | public `networking` config                                   | client/shared                             | current session; server remains authoritative          |
| New arcade wind/sailing/rowing tuning                                                 | `wind`, `sailing`, `rowing`, and each boat's `sailing` block | server/shared gameplay                    | new rooms; client uses public snapshot                 |
| New sail workshop choices                                                             | `customization.sail`                                         | client presentation + server sanitization | current session; existing profiles migrate to defaults |

Intentional constants remain for implementation details such as `Math.PI`, shader loop bounds, effect interpolation, and fixed geometry/math safety caps. They are not balance knobs and are not duplicated authoritative configuration. The protocol schema retains bootstrap defaults so a state object can be constructed before the server assigns its immutable room snapshot; the server assignment is authoritative.

No YAML hot watcher was added in this migration. Add one only for visual/tuning paths in development, with validation and immutable active-room snapshots.

## Sailing authority and prediction

Each room snapshots its wind preset and seed at creation. At the fixed server tick, the room samples the deterministic wind state, accepts only adjacent `FURLED`/`HALF`/`FULL` transitions with monotonic input sequences, and advances rowing plus sail forces authoritatively. The client runs the same pure sailing math against the public config and reconciles to `PlayerState`; visuals interpolate the authoritative sail deployment and wind direction.

The initial boat remains fully playable with rowing alone. Sailing adds directional force rather than replacing throttle, headwind reduces efficiency and adds drag, crosswind creates lateral drift and yaw/roll influence, and `absolute_maximum_speed` is protected by the configured soft speed limit.
