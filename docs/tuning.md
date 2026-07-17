# Tuning and asset reference

This is the quick reference for changing Tidefire without searching through
the code. The source of truth is [`config/default.yaml`](../config/default.yaml);
`config/development.yaml` and `config/production.yaml` only override values.

After changing configuration, validate it and restart the server. Existing
rooms keep the values they received when they were created.

```bash
pnpm config:validate
pnpm prod:update -- --check
```

`config_version`, `game.version`, and `game.protocol_version` identify the
configuration and network contract. Change them only when deliberately
migrating clients and servers together. `environment.name` and
`environment.production` select the runtime environment; production overrides
are in `config/production.yaml`.

## How to read values

- Distances are game units and speeds are game units per second.
- Angles ending in `_deg` are degrees. Other angles are radians.
- Values from `0` to `1` are usually multipliers, strengths, ratios, or
  normalized colors.
- `value` inside a color palette is a hexadecimal RGB color written as a
  decimal YAML number. `0xff0000` is red when written in code.
- A higher `roughness` looks more matte; a higher `metalness` looks more like
  metal.

## World, server, and networking

| Path                                    | Meaning                                                             |
| --------------------------------------- | ------------------------------------------------------------------- |
| `environment.boundary_coastline_width`  | Width of the outer coast band.                                      |
| `environment.coastline_variation`       | Random variation in the coastline.                                  |
| `environment.beach_width`               | Dry beach width.                                                    |
| `environment.wet_sand_width`            | Wet sand band between beach and water.                              |
| `environment.shallow_water_width`       | Shallow-water band near land.                                       |
| `environment.outer_land_height`         | Height of land outside the arena.                                   |
| `environment.atmospheric_fade_distance` | Distance where fog fades the world.                                 |
| `environment.island_height_scale`       | Overall island elevation multiplier.                                |
| `environment.island_slope`              | Steepness of generated island sides.                                |
| `environment.terrain_noise`             | Small-scale terrain variation.                                      |
| `environment.vegetation_density`        | Amount of island vegetation.                                        |
| `environment.rock_density`              | Amount of island rock decoration.                                   |
| `server.port` / `server.host`           | Server bind address and port.                                       |
| `server.playground_enabled`             | Enables the Colyseus playground; keep false in production.          |
| `server.tick_rate_hz`                   | Authoritative simulation updates per second.                        |
| `server.fixed_delta_seconds`            | Simulation step duration; keep aligned with tick rate.              |
| `server.patch_rate_ms`                  | How often state patches are sent to clients.                        |
| `server.max_clients`                    | Maximum connected clients per server process.                       |
| `server.max_messages_per_second`        | Per-client message safety limit.                                    |
| `server.reconnection_window_seconds`    | Time allowed for a disconnected player to return.                   |
| `server.client_dist`                    | Directory served by the server for the built client.                |
| `networking.input_send_rate_hz`         | Client movement input send rate.                                    |
| `networking.aim_send_rate_hz`           | Client cannon aim send rate.                                        |
| `networking.interpolation_delay_ms`     | Remote-player smoothing delay; higher is smoother but less current. |
| `networking.max_input_queue`            | Maximum queued inputs per player.                                   |
| `networking.max_sequence_jump`          | Largest accepted input sequence jump.                               |
| `networking.max_prediction_buffer`      | Number of local prediction frames retained.                         |
| `networking.room_code_length`           | Length of generated room codes.                                     |
| `networking.room_code_alphabet`         | Characters allowed in room codes.                                   |
| `room.max_players`                      | Default room capacity.                                              |
| `room_settings.allowed_overrides`       | Config paths a room creator may change.                             |

## Wind, map, ocean, and sky

| Path                                                      | Meaning                                                                                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `wind.preset`                                             | Active wind preset: `still`, `light`, `normal`, `strong`, or `gale`.                                                            |
| `wind.direction_mode`                                     | `fixed` keeps one direction; `slow_shifting` changes it gradually.                                                              |
| `wind.seed`                                               | Deterministic wind random seed. Change it for a different pattern.                                                              |
| `wind.base_direction_deg`                                 | Starting wind direction.                                                                                                        |
| `wind.presets.*.base_speed`                               | Typical speed for a preset.                                                                                                     |
| `wind.presets.*.minimum_speed` / `maximum_speed`          | Speed clamp.                                                                                                                    |
| `wind.presets.*.direction_variation_deg`                  | Maximum direction movement around the base direction.                                                                           |
| `wind.presets.*.direction_change_speed`                   | How quickly the direction shifts.                                                                                               |
| `wind.presets.*.gust_frequency`                           | Chance/frequency of gust events.                                                                                                |
| `wind.presets.*.gust_strength`                            | Extra wind multiplier during gusts.                                                                                             |
| `wind.presets.*.gust_duration_seconds`                    | Gust lifetime.                                                                                                                  |
| `map.preset`                                              | Active map preset.                                                                                                              |
| `map.size`                                                | Arena diameter. `min_size` and `max_size` bound it.                                                                             |
| `map.presets.*.size`                                      | Size for a named map preset.                                                                                                    |
| `map.presets.*.island_coverage`                           | Fraction of map occupied by islands.                                                                                            |
| `map.presets.*.spawn_distance`                            | Distance of player spawns from the center.                                                                                      |
| `ocean.sea_state`                                         | Active sea state: `calm`, `normal`, `rough`, `chaotic`, or `storm`.                                                             |
| `ocean.sea_states.*.turbulence`                           | How strongly waves disturb boats.                                                                                               |
| `ocean.sea_states.*.amplitude_multiplier`                 | Wave height multiplier.                                                                                                         |
| `ocean.sea_states.*.speed_multiplier`                     | Wave animation speed multiplier.                                                                                                |
| `ocean.physics.sea_level`                                 | Water surface height.                                                                                                           |
| `ocean.physics.components[]`                              | Each wave: direction, amplitude, wavelength, speed, steepness, and phase. Add or remove components for a different sea pattern. |
| `ocean.visual.deep_color` / `shallow_color`               | Deep and shallow water colors.                                                                                                  |
| `ocean.visual.horizon_color`                              | Water color at the horizon.                                                                                                     |
| `ocean.visual.absorption`                                 | How quickly water hides depth.                                                                                                  |
| `ocean.visual.transparency`                               | How much underwater color shows through.                                                                                        |
| `ocean.visual.fresnel_strength`                           | Edge reflection strength.                                                                                                       |
| `ocean.visual.refraction_strength`                        | Distortion through the water surface.                                                                                           |
| `ocean.visual.sun_reflection`                             | Sun reflection brightness.                                                                                                      |
| `ocean.visual.crest_foam` / `shoreline_foam`              | Wave-top and coast foam strength.                                                                                               |
| `ocean.visual.caustic_intensity`                          | Underwater light pattern strength.                                                                                              |
| `ocean.visual.seabed_depth`                               | Depth at which the shallow seabed color fades out.                                                                              |
| `ocean.visual.seabed_shallow_color` / `seabed_deep_color` | Underwater seabed colors.                                                                                                       |
| `ocean.visual.target_geometry_segments`                   | Water mesh detail; higher costs more GPU time.                                                                                  |
| `sky.zenith_color` / `horizon_color`                      | Top and horizon sky colors.                                                                                                     |
| `sky.sun_color`                                           | Sun and highlight color.                                                                                                        |
| `sky.sun_elevation`                                       | Sun height in degrees.                                                                                                          |
| `sky.sun_disk_degrees` / `sun_halo_degrees`               | Apparent sun and halo size.                                                                                                     |
| `sky.sun_disk_strength` / `sun_halo_strength`             | Sun and halo brightness.                                                                                                        |
| `sky.cloud_coverage` / `cloud_speed` / `cloud_scale`      | Cloud amount, movement speed, and pattern scale.                                                                                |
| `sky.cloud_shadow_strength`                               | Darkness of cloud shadows.                                                                                                      |
| `sky.storm_multiplier`                                    | Extra storm contrast and atmosphere.                                                                                            |

## Boats, sailing, and combat

### Boat definition

Add another entry under `boats.definitions` to create a boat type. The
`BALANCED_SKIF` values are the starting balance point.

| Path                                                                                     | Meaning                                                     |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `boats.definitions.*.id` / `display_name` / `enabled`                                    | Definition identity, UI label, and availability.            |
| `boats.definitions.*.max_health`                                                         | Hull health.                                                |
| `boats.definitions.*.max_forward_speed` / `max_reverse_speed`                            | Hard speed limits.                                          |
| `boats.definitions.*.acceleration` / `reverse_acceleration`                              | Throttle response.                                          |
| `boats.definitions.*.drag`                                                               | General movement drag.                                      |
| `boats.definitions.*.turn_rate`                                                          | Maximum steering response.                                  |
| `boats.definitions.*.lateral_resistance`                                                 | Resistance to sideways sliding.                             |
| `boats.definitions.*.turbulence_resistance`                                              | Resistance to wave disturbance.                             |
| `boats.definitions.*.length` / `width`                                                   | Physical boat dimensions.                                   |
| `boats.definitions.*.handling.mass`                                                      | Inertia multiplier.                                         |
| `boats.definitions.*.handling.forward_acceleration` / `reverse_acceleration`             | Actual handling acceleration.                               |
| `boats.definitions.*.handling.maximum_forward_speed` / `maximum_reverse_speed`           | Handling-layer speed limits.                                |
| `boats.definitions.*.handling.forward_drag` / `lateral_drag` / `angular_drag`            | Linear, sideways, and rotation damping.                     |
| `boats.definitions.*.handling.minimum_steering_authority` / `maximum_steering_authority` | Steering range at slow and fast speeds.                     |
| `boats.definitions.*.handling.steering_reference_speed`                                  | Speed where steering authority reaches its reference point. |
| `boats.definitions.*.handling.wave_drift_multiplier` / `wave_yaw_multiplier`             | How much waves move and rotate the boat.                    |
| `boats.definitions.*.handling.shallow_water_drag_multiplier`                             | Extra drag near islands.                                    |
| `boats.definitions.*.handling.shoreline_bounce`                                          | Push away from the shoreline.                               |
| `boats.definitions.*.handling.buoyancy.sample_points`                                    | Buoyancy probes as `{x,y,z,strength}` positions.            |
| `boats.definitions.*.handling.buoyancy.buoyancy_spring` / `buoyancy_damping`             | Vertical float spring and damping.                          |
| `boats.definitions.*.handling.buoyancy.rotational_spring` / `rotational_damping`         | Pitch and roll recovery.                                    |
| `boats.definitions.*.handling.buoyancy.maximum_pitch` / `maximum_roll`                   | Maximum wave tilt in radians.                               |
| `boats.definitions.*.handling.buoyancy.water_drag` / `submerged_drag_multiplier`         | Water resistance and extra resistance when submerged.       |
| `boats.definitions.*.handling.assist.auto_stability`                                     | Uprighting help.                                            |
| `boats.definitions.*.handling.assist.steering_recovery`                                  | How quickly steering returns to neutral.                    |
| `boats.definitions.*.handling.assist.maximum_wave_impulse`                               | Cap on one wave impulse.                                    |
| `boats.definitions.*.handling.assist.maximum_angular_velocity`                           | Rotation speed cap.                                         |
| `boats.definitions.*.handling.assist.minimum_control_authority`                          | Minimum control retained in difficult conditions.           |
| `boats.definitions.*.sailing.sail_power` / `sail_area`                                   | Wind force contribution.                                    |
| `boats.definitions.*.sailing.crosswind_resistance`                                       | Sideways resistance while using the sail.                   |
| `boats.definitions.*.sailing.wind_roll_resistance`                                       | Stability against wind roll.                                |
| `boats.definitions.*.sailing.rowing_power_multiplier` / `sailing_speed_multiplier`       | Boat-specific propulsion multipliers.                       |
| `boats.definitions.*.sailing.mast_height`                                                | Visual and physics mast height.                             |
| `boat_visual.scale`                                                                      | Rendered boat size only.                                    |
| `boat_visual.waterline_offset`                                                           | Visual position relative to the water.                      |
| `boat_visual.wake_strength` / `spray_strength`                                           | Wake and spray visibility.                                  |
| `boat_visual.sail_billow` / `sail_flutter` / `sail_luff`                                 | Sail fullness, flutter, and loose-edge movement.            |
| `boat_visual.boom_limit_degrees`                                                         | Maximum visual boom angle.                                  |
| `boat_visual.cloth_subdivisions`                                                         | Sail mesh detail; higher is smoother but costs more.        |

### Weapon and ammunition

| Path                                                                      | Meaning                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------- |
| `weapons.definitions.*.id` / `display_name` / `enabled`                   | Weapon identity, UI label, and availability.      |
| `weapons.definitions.*.category` / `trigger_mode`                         | Weapon category and input behavior.               |
| `weapons.definitions.*.compatible_ammunition_ids`                         | Ammunition selectable for the weapon.             |
| `weapons.definitions.*.fire_cooldown_seconds`                             | Time between shots.                               |
| `weapons.definitions.*.minimum_charge_seconds` / `maximum_charge_seconds` | Charge range for charge-release weapons.          |
| `weapons.definitions.*.minimum_power` / `maximum_power`                   | Projectile power at the charge endpoints.         |
| `weapons.definitions.*.yaw_speed` / `pitch_speed`                         | Cannon aim speed.                                 |
| `weapons.definitions.*.minimum_pitch` / `maximum_pitch`                   | Vertical aim limits in radians.                   |
| `weapons.definitions.*.minimum_relative_yaw` / `maximum_relative_yaw`     | Horizontal aim limits in radians.                 |
| `weapons.definitions.*.minimum_muzzle_speed` / `maximum_muzzle_speed`     | Projectile speed range.                           |
| `ammunition.definitions.*.radius`                                         | Projectile collision radius.                      |
| `ammunition.definitions.*.id` / `display_name` / `enabled`                | Ammunition identity, UI label, and availability.  |
| `ammunition.definitions.*.behavior`                                       | Ballistic or explosive projectile behavior.       |
| `ammunition.definitions.*.gravity_scale`                                  | Gravity applied to the projectile.                |
| `ammunition.definitions.*.drag`                                           | Air/water travel drag.                            |
| `ammunition.definitions.*.base_damage`                                    | Direct hit damage.                                |
| `ammunition.definitions.*.splash_radius` / `splash_damage`                | Area effect size and damage.                      |
| `ammunition.definitions.*.lifetime_seconds`                               | Projectile lifetime.                              |
| `ammunition.definitions.*.reload_seconds`                                 | Ammunition reload delay.                          |
| `projectiles.max_active_per_player` / `max_active_per_room`               | Projectile safety caps.                           |
| `projectiles.boundary_multiplier`                                         | How far beyond the arena a projectile may travel. |
| `damage.direct_multiplier` / `splash_multiplier`                          | Global direct and splash damage scaling.          |
| `damage.minimum` / `maximum` / `round_to`                                 | Damage bounds and rounding step.                  |
| `damage.maximum_single_hit`                                               | Maximum damage from one hit.                      |
| `damage.friendly_fire`                                                    | Whether allies can damage one another.            |
| `damage.environmental_enabled`                                            | Whether environmental damage is active.           |
| `collisions.boat_radius` / `boat_distance`                                | Collision shape and minimum boat spacing.         |
| `collisions.maximum_impulse` / `restitution`                              | Collision push strength and bounce.               |
| `collisions.shoreline_bounce`                                             | Shoreline push strength.                          |
| `collisions.island_damage.minimum_impact_speed`                           | Speed required to damage a boat on land.          |
| `collisions.island_damage.damage_per_speed_unit` / `maximum_damage`       | Impact damage scale and cap.                      |
| `collisions.island_damage.cooldown_seconds`                               | Delay between island damage events.               |
| `collisions.island_damage.camera_shake_multiplier`                        | Camera shake from island impacts.                 |
| `respawn.delay_seconds`                                                   | Time before a sunk boat returns.                  |
| `respawn.immunity_seconds`                                                | Spawn protection duration.                        |
| `respawn.recovery_cooldown_seconds` / `recovery_immunity_seconds`         | Limits and protection for recovery actions.       |
| `spawn.boundary_margin`                                                   | Minimum spawn distance from the arena edge.       |
| `spawn.minimum_island_distance` / `minimum_boat_distance`                 | Spawn safety distances.                           |
| `targets.count` / `respawn_seconds`                                       | Number of targets and target respawn delay.       |
| `targets.enabled`                                                         | Enables environmental targets.                    |

### Sailing and rowing

| Path                                                                           | Meaning                                                             |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `sailing.enabled` / `default_state`                                            | Master sailing switch and starting sail state.                      |
| `sailing.transition.*_seconds`                                                 | Time between furled, half, and full sail states.                    |
| `sailing.minimum_change_interval_seconds`                                      | Minimum delay between sail commands.                                |
| `sailing.states.*.deployment`                                                  | Visual/physics sail amount from `0` to `1`.                         |
| `sailing.states.*.wind_force_multiplier`                                       | Wind propulsion in that state.                                      |
| `sailing.states.*.lateral_force_multiplier`                                    | Crosswind drift in that state.                                      |
| `sailing.states.*.steering_multiplier` / `stability_multiplier`                | Steering and stability while sailing.                               |
| `sailing.states.*.drag_multiplier`                                             | Extra movement drag.                                                |
| `sailing.efficiency.*`                                                         | Wind-angle efficiency: tailwind, quarters, crosswind, and headwind. |
| `sailing.efficiency.smoothing`                                                 | How quickly efficiency changes with wind angle.                     |
| `sailing.physics.forward_force_multiplier` / `lateral_force_multiplier`        | Forward and sideways sail force.                                    |
| `sailing.physics.yaw_torque_multiplier` / `roll_torque_multiplier`             | Sail-driven turning and rolling.                                    |
| `sailing.physics.maximum_sail_bonus_speed`                                     | Maximum speed bonus from the sail.                                  |
| `sailing.physics.absolute_maximum_speed`                                       | Final sailing speed cap.                                            |
| `sailing.physics.soft_speed_limit_start`                                       | Speed where additional force begins fading.                         |
| `sailing.physics.headwind_drag_multiplier`                                     | Extra drag into the wind.                                           |
| `sailing.physics.airborne_force_multiplier` / `shallow_water_force_multiplier` | Sail force while airborne or in shallow water.                      |
| `sailing.visual.maximum_boom_angle_deg`                                        | Visual boom angle limit.                                            |
| `sailing.visual.boom_smoothing`                                                | Boom response speed.                                                |
| `sailing.visual.sail_flutter_strength` / `sail_flutter_speed`                  | Cloth flutter amount and speed.                                     |
| `sailing.visual.strong_wind_bend_strength`                                     | Mast bend in strong wind.                                           |
| `rowing.forward_force` / `reverse_force`                                       | Oar propulsion.                                                     |
| `rowing.enabled` / `stamina_enabled`                                           | Enables rowing and optional stamina consumption.                    |
| `rowing.maximum_forward_speed` / `maximum_reverse_speed`                       | Rowing speed caps.                                                  |
| `rowing.force_falloff_start_speed`                                             | Speed where rowing starts losing power.                             |
| `rowing.force_at_maximum_speed`                                                | Remaining rowing power at the speed cap.                            |
| `rowing.steering_assistance`                                                   | Steering help while rowing.                                         |
| `rowing.animation_rate`                                                        | Oar animation multiplier.                                           |

## Rendering, menu, audio, workshop, and uploads

| Path                                                             | Meaning                                                               |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| `rendering.target_fps` / `minimum_acceptable_fps`                | Desired and lower performance targets.                                |
| `rendering.dynamic_quality`                                      | Allows automatic quality changes.                                     |
| `rendering.sample_window_seconds`                                | FPS measurement window.                                               |
| `rendering.quality_cooldown_seconds`                             | Delay between quality changes.                                        |
| `rendering.default_quality`                                      | Starting preset: `low`, `medium`, or `high`.                          |
| `rendering.performance_overlay.*`                                | Always-visible FPS, frame-time, and RTT overlay settings.             |
| `rendering.quality_presets.*.pixel_ratio`                        | Resolution scale.                                                     |
| `rendering.quality_presets.*.shadows` / `effects` / `caustics`   | Toggle expensive visual features.                                     |
| `rendering.quality_presets.*.water_segments`                     | Water mesh resolution.                                                |
| `rendering.quality_presets.*.crest_foam`                         | Toggle crest foam.                                                    |
| `menu_preview.render_scale` / `maximum_pixel_ratio`              | Workshop preview resolution.                                          |
| `menu_preview.ocean_resolution`                                  | Preview water resolution.                                             |
| `menu_preview.preview_world_size`                                | Size of the preview scene.                                            |
| `menu_preview.ocean_seed`                                        | Deterministic preview wave seed.                                      |
| `menu_preview.boat.*`                                            | Preview boat anchoring, drift, spring, bob, and tilt response.        |
| `menu_preview.camera.*`                                          | Preview camera distance, height, follow response, and wave influence. |
| `menu_preview.transitions.*_seconds`                             | Preview blend times.                                                  |
| `menu_preview.effects.*`                                         | Preview foam, spray, wake, and particle cap.                          |
| `menu_preview.performance.*_fps`                                 | Frame-rate targets for hidden, reduced-motion, and normal modes.      |
| `audio.*_volume` / `master_volume`                               | Audio mix levels.                                                     |
| `audio.pitch_variation` / `volume_variation`                     | Random variation for repeated sounds.                                 |
| `audio.maximum_simultaneous_sounds`                              | Audio voice cap.                                                      |
| `audio.spatial_attenuation`                                      | Distance falloff for world sounds.                                    |
| `workshop.enable_custom_colors`                                  | Enables color customization.                                          |
| `workshop.enable_custom_sail_upload`                             | Enables player sail images.                                           |
| `workshop.allowed_file_formats`                                  | Accepted image MIME types.                                            |
| `workshop.maximum_source_bytes` / `maximum_processed_bytes`      | Upload and processed image size limits.                               |
| `workshop.maximum_dimensions`                                    | Maximum source image dimension.                                       |
| `workshop.output_dimensions` / `thumbnail_dimensions`            | Processed image and thumbnail sizes.                                  |
| `workshop.available_fit_modes`                                   | Allowed image fitting modes.                                          |
| `workshop.recent_color_count`                                    | Number of colors saved in the picker.                                 |
| `workshop.enable_eyedropper`                                     | Enables color sampling from the sail image.                           |
| `upload_server.upload_rate_limit` / `upload_rate_window_seconds` | Upload requests allowed per time window.                              |
| `upload_server.upload_count_limit`                               | Temporary uploads allowed per player/session.                         |
| `upload_server.asset_expiry_seconds`                             | Lifetime of temporary sail assets.                                    |
| `upload_server.temporary_storage_cap_bytes`                      | Total temporary asset storage cap.                                    |
| `upload_server.maximum_concurrent_processing`                    | Image processing concurrency.                                         |
| `upload_server.cleanup_interval_seconds`                         | Temporary asset cleanup interval.                                     |
| `combat.trajectory_segments`                                     | Aim preview line detail.                                              |
| `combat.trajectory_animation_speed`                              | Aim preview movement speed.                                           |
| `combat.charge_indicator_size` / `charge_indicator_position`     | Cannon charge indicator layout.                                       |
| `combat.camera_kick` / `shake_strength`                          | Firing and impact camera movement.                                    |
| `combat.particle_counts.*`                                       | Particle counts for each combat effect.                               |
| `combat.trail_lifetime`                                          | Projectile trail lifetime.                                            |
| `combat.explosion_intensity`                                     | Explosion brightness/strength.                                        |

## Colors and visual assets

Palette entries under `customization` contain an `id`, a display name, and a
`value`. Add an entry to make it selectable in the workshop, then make sure
the corresponding allowed ID is exposed by the config schema. Weapon finish
entries also have `roughness`, `metalness`, and `env_map_intensity`.

| Asset                          | Path                                                                            | Purpose and safe tuning                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Boat model                     | `apps/client/public/assets/models/boat/boat-speed-a.glb`                        | Main skiff model. Change scale, axis, waterline, and cannon mount in `apps/client/src/assets/AssetCatalog.ts`. |
| Cannon model                   | `apps/client/public/assets/models/pirate/cannon.glb`                            | Cannon mesh. Cannon metal uses the local PBR maps below.                                                       |
| Island rock/palm               | `apps/client/public/assets/models/pirate/rocks-a.glb`, `palm-detailed-bend.glb` | Optional island decoration.                                                                                    |
| Wood diffuse/normal/roughness  | `apps/client/public/assets/textures/wood/`                                      | Hull and deck surface detail. Keep the three maps at the same scale.                                           |
| Metal diffuse/normal/roughness | `apps/client/public/assets/textures/metal/metal_plate_02/`                      | Cannon and metal fitting detail. Keep the three maps from the same material.                                   |
| Audio                          | `apps/client/public/assets/audio/`                                              | Local UI, impact, and feedback sounds. Mix levels are under `audio`.                                           |
| Player sail                    | Temporary upload endpoint                                                       | Sanitized, resized, and expired by the `workshop` and `upload_server` values.                                  |

For model entries in `AssetCatalog.ts`, `scale` changes size, `rotation` changes
the imported orientation, `castShadow` controls shadow creation, and
`receiveShadow` controls whether the model receives shadows. For a boat visual,
`visualScale` is the boat-only scale, `modelForwardAxis` tells aiming which way
the model faces, `waterlineOffset` moves it against the water, and
`cannonMountOffset` places the cannon.

Do not hotlink new runtime assets. Record a third-party source and license in
[`THIRD_PARTY_ASSETS.md`](../THIRD_PARTY_ASSETS.md), then keep the asset local.

## Security and operational values

| Path                               | Meaning                                                     |
| ---------------------------------- | ----------------------------------------------------------- |
| `assets.hotlinking_allowed`        | Must remain false so the client only uses local assets.     |
| `assets.base_path`                 | Public URL prefix for assets.                               |
| `security.allowed_origins`         | Browser origins allowed to connect.                         |
| `security.rate_limiting_enabled`   | Enables request/message limits.                             |
| `security.arbitrary_asset_urls`    | Must remain false; prevents remote asset injection.         |
| `security.arbitrary_shader_source` | Must remain false; prevents user-provided shader execution. |
| `logging.level`                    | Server log verbosity.                                       |
| `integrations.steam_app_id`        | Steam integration identifier; `0` disables it.              |
| `testing.deterministic_seed`       | Stable seed used by tests.                                  |

## Safe tuning order

1. Start with `wind`, `ocean.sea_state`, `map.preset`, and `boat_visual` for
   the feel of a match.
2. Tune one boat, weapon, or ammunition value at a time and run the tests.
3. Keep `server.tick_rate_hz`, `fixed_delta_seconds`, protocol versions, and
   security settings unchanged unless you are changing the architecture.
4. Run `pnpm config:validate` before shipping. For a production update, use
   `pnpm prod:update -- --check`.
