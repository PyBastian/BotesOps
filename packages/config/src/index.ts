import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile as readFileAsync } from "node:fs/promises";
import { resolve } from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import type { PublicConfigResponse, PublicGameConfig } from "./public.js";

const finite = z.number().finite();
const nonNegative = finite.nonnegative();
const positive = finite.positive();
const hexColor = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Expected a six-digit hex color");
const enabled = z.boolean().default(true);

const samplePointSchema = z
  .object({
    x: finite,
    y: finite,
    z: finite,
    strength: nonNegative,
  })
  .strict();

const boatSchema = z
  .object({
    id: z.string().min(1),
    display_name: z.string().min(1),
    enabled,
    max_health: positive,
    max_forward_speed: positive,
    max_reverse_speed: nonNegative,
    acceleration: positive,
    reverse_acceleration: positive,
    drag: nonNegative,
    turn_rate: positive,
    lateral_resistance: nonNegative,
    turbulence_resistance: nonNegative,
    length: positive,
    width: positive,
    mass_class: positive,
    handling: z
      .object({
        mass: positive,
        forward_acceleration: positive,
        reverse_acceleration: positive,
        maximum_forward_speed: positive,
        maximum_reverse_speed: nonNegative,
        forward_drag: nonNegative,
        lateral_drag: nonNegative,
        angular_drag: nonNegative,
        minimum_steering_authority: nonNegative,
        maximum_steering_authority: positive,
        steering_reference_speed: positive,
        wave_drift_multiplier: nonNegative,
        wave_yaw_multiplier: nonNegative,
        shallow_water_drag_multiplier: positive,
        shoreline_bounce: nonNegative,
        buoyancy: z
          .object({
            sample_points: z.array(samplePointSchema).min(1),
            buoyancy_spring: nonNegative,
            buoyancy_damping: nonNegative,
            rotational_spring: nonNegative,
            rotational_damping: nonNegative,
            maximum_pitch: nonNegative,
            maximum_roll: nonNegative,
            water_drag: nonNegative,
            submerged_drag_multiplier: positive,
          })
          .strict(),
        assist: z
          .object({
            auto_stability: nonNegative,
            steering_recovery: nonNegative,
            maximum_wave_impulse: nonNegative,
            maximum_angular_velocity: nonNegative,
            minimum_control_authority: nonNegative,
          })
          .strict(),
      })
      .strict(),
    sailing: z
      .object({
        supports_sail: z.boolean(),
        sail_power: nonNegative,
        sail_area: nonNegative,
        crosswind_resistance: nonNegative,
        wind_roll_resistance: nonNegative,
        rowing_power_multiplier: nonNegative,
        sailing_speed_multiplier: nonNegative,
        mast_height: nonNegative,
        sail_visual_definition_id: z.string().min(1),
      })
      .strict(),
  })
  .strict();

const ammunitionSchema = z
  .object({
    id: z.string().min(1),
    display_name: z.string().min(1),
    enabled,
    behavior: z.enum(["BALLISTIC", "EXPLOSIVE"]),
    radius: nonNegative,
    gravity_scale: nonNegative,
    drag: nonNegative,
    base_damage: nonNegative,
    splash_radius: nonNegative,
    splash_damage: nonNegative,
    lifetime_seconds: positive,
    reload_seconds: positive,
    effect_id: z.string().min(1),
  })
  .strict();

const triggerMode = z.enum([
  "CHARGE_RELEASE",
  "SEMI_AUTOMATIC",
  "AUTOMATIC",
  "CONTINUOUS",
  "PRESS_RELEASE_ACTION",
]);
const weaponSchema = z
  .object({
    id: z.string().min(1),
    display_name: z.string().min(1),
    enabled,
    category: z.enum([
      "CANNON",
      "MACHINE_GUN",
      "FLAMETHROWER",
      "GRAPPLING_HOOK",
    ]),
    trigger_mode: triggerMode,
    compatible_ammunition_ids: z.array(z.string().min(1)).min(1),
    fire_cooldown_seconds: positive,
    minimum_charge_seconds: nonNegative,
    maximum_charge_seconds: nonNegative,
    rounds_per_second: positive.optional(),
    continuous_effect_id: z.string().min(1).optional(),
    minimum_power: nonNegative,
    maximum_power: nonNegative,
    yaw_speed: positive,
    pitch_speed: positive,
    minimum_pitch: finite,
    maximum_pitch: finite,
    minimum_relative_yaw: finite,
    maximum_relative_yaw: finite,
    minimum_muzzle_speed: positive,
    maximum_muzzle_speed: positive,
  })
  .strict();

const qualitySchema = z
  .object({
    pixel_ratio: positive,
    shadows: z.boolean(),
    effects: z.boolean(),
    caustics: z.boolean(),
    water_segments: z.number().int().positive(),
    crest_foam: z.boolean(),
  })
  .strict();

const menuPreviewSchema = z
  .object({
    enabled: z.boolean(),
    render_scale: z.number().positive(),
    maximum_pixel_ratio: z.number().positive(),
    ocean_resolution: z.number().int().positive(),
    preview_world_size: z.number().positive(),
    ocean_seed: z.number().int(),
    boat: z
      .object({
        anchored_mode: z.boolean(),
        maximum_drift_distance: z.number().nonnegative(),
        return_spring: z.number().nonnegative(),
        vertical_response: z.number().nonnegative(),
        angular_response: z.number().nonnegative(),
        maximum_pitch_degrees: z.number().nonnegative(),
        maximum_roll_degrees: z.number().nonnegative(),
      })
      .strict(),
    camera: z
      .object({
        minimum_distance: z.number().positive(),
        maximum_distance: z.number().positive(),
        default_distance: z.number().positive(),
        target_height: finite,
        follow_response: z.number().nonnegative(),
        wave_influence: z.number().min(0).max(1),
      })
      .strict(),
    transitions: z
      .object({
        sea_state_blend_seconds: z.number().nonnegative(),
        wind_blend_seconds: z.number().nonnegative(),
        sail_blend_seconds: z.number().nonnegative(),
      })
      .strict(),
    effects: z
      .object({
        foam: z.boolean(),
        spray: z.boolean(),
        wake: z.boolean(),
        maximum_particles: z.number().int().nonnegative(),
      })
      .strict(),
    performance: z
      .object({
        hidden_tab_fps: z.number().positive(),
        reduced_motion_fps: z.number().positive(),
        normal_fps: z.number().positive(),
      })
      .strict(),
  })
  .strict();

const configSchemaBase = z
  .object({
    config_version: z.number().int().positive(),
    game: z
      .object({
        version: z.string().min(1),
        protocol_version: z.number().int().positive(),
      })
      .strict(),
    environment: z
      .object({
        name: z.enum(["development", "production", "test"]),
        production: z.boolean(),
        boundary_coastline_width: positive,
        coastline_variation: nonNegative,
        beach_width: nonNegative,
        wet_sand_width: nonNegative,
        shallow_water_width: nonNegative,
        outer_land_height: nonNegative,
        atmospheric_fade_distance: positive,
        island_height_scale: nonNegative,
        island_slope: positive,
        terrain_noise: nonNegative,
        vegetation_density: z.number().min(0).max(1),
        rock_density: z.number().min(0).max(1),
      })
      .strict(),
    server: z
      .object({
        host: z.string().min(1),
        port: z.number().int().min(1).max(65535),
        playground_enabled: z.boolean(),
        monitoring_enabled: z.boolean(),
        metrics_enabled: z.boolean(),
        tick_rate_hz: positive,
        fixed_delta_seconds: positive,
        patch_rate_ms: positive,
        max_clients: z.number().int().positive(),
        max_messages_per_second: z.number().int().positive(),
        reconnection_window_seconds: nonNegative,
        client_dist: z.string().min(1),
      })
      .strict(),
    networking: z
      .object({
        input_send_rate_hz: positive,
        aim_send_rate_hz: positive,
        interpolation_delay_ms: nonNegative,
        max_input_queue: z.number().int().positive(),
        max_sequence_jump: z.number().int().positive(),
        max_prediction_buffer: z.number().int().positive(),
        room_code_length: z.number().int().positive(),
        room_code_alphabet: z.string().min(1),
      })
      .strict(),
    room: z
      .object({
        max_players: z.number().int().positive(),
      })
      .strict(),
    room_settings: z
      .object({
        allowed_overrides: z.array(z.string().min(1)),
      })
      .strict(),
    wind: z
      .object({
        enabled: z.boolean(),
        preset: z.string().min(1),
        direction_mode: z.enum(["fixed", "slow_shifting"]),
        seed: z.number().int(),
        base_direction_deg: finite,
        presets: z.record(
          z
            .object({
              base_speed: nonNegative,
              minimum_speed: nonNegative,
              maximum_speed: nonNegative,
              direction_variation_deg: nonNegative,
              direction_change_speed: nonNegative,
              gust_frequency: nonNegative,
              gust_strength: nonNegative,
              gust_duration_seconds: nonNegative,
            })
            .strict(),
        ),
      })
      .strict(),
    map: z
      .object({
        default_preset: z.string().min(1),
        preset: z.string().min(1),
        size: positive,
        min_size: positive,
        max_size: positive,
        presets: z.record(
          z
            .object({
              size: positive,
              island_coverage: nonNegative,
              spawn_distance: nonNegative,
            })
            .strict(),
        ),
      })
      .strict(),
    ocean: z
      .object({
        default_sea_state: z.string().min(1),
        sea_state: z.string().min(1),
        sea_states: z.record(
          z
            .object({
              turbulence: finite,
              amplitude_multiplier: nonNegative,
              speed_multiplier: nonNegative,
            })
            .strict(),
        ),
        physics: z
          .object({
            sea_level: finite,
            components: z
              .array(
                z
                  .object({
                    direction_x: finite,
                    direction_z: finite,
                    amplitude: nonNegative,
                    wavelength: positive,
                    speed: finite,
                    steepness: nonNegative,
                    phase: finite,
                  })
                  .strict(),
              )
              .min(1),
          })
          .strict(),
        visual: z
          .object({
            deep_color: hexColor,
            shallow_color: hexColor,
            horizon_color: hexColor,
            absorption: nonNegative,
            transparency: z.number().min(0).max(1),
            fresnel_strength: nonNegative,
            refraction_strength: nonNegative,
            sun_reflection: nonNegative,
            crest_foam: nonNegative,
            shoreline_foam: nonNegative,
            caustic_intensity: nonNegative,
            seabed_depth: positive,
            seabed_shallow_color: hexColor,
            seabed_deep_color: hexColor,
            target_geometry_segments: z.number().int().positive(),
          })
          .strict(),
      })
      .strict(),
    sky: z
      .object({
        zenith_color: hexColor,
        horizon_color: hexColor,
        sun_color: hexColor,
        sun_elevation: finite,
        sun_disk_degrees: positive,
        sun_halo_degrees: positive,
        sun_disk_strength: nonNegative,
        sun_halo_strength: nonNegative,
        cloud_coverage: z.number().min(0).max(1),
        cloud_speed: nonNegative,
        cloud_scale: positive,
        cloud_shadow_strength: z.number().min(0).max(1),
        storm_multiplier: nonNegative,
      })
      .strict(),
    boat_visual: z
      .object({
        scale: positive,
        waterline_offset: finite,
        wake_strength: nonNegative,
        spray_strength: nonNegative,
        sail_billow: nonNegative,
        sail_flutter: nonNegative,
        sail_luff: nonNegative,
        boom_limit_degrees: nonNegative,
        cloth_subdivisions: z.number().int().positive(),
      })
      .strict(),
    menu_preview: menuPreviewSchema,
    islands: z
      .object({
        coverage: nonNegative,
        min_coverage: nonNegative,
        max_coverage: nonNegative,
        shallow_water_distance: nonNegative,
        collision_distance: nonNegative,
        count: z.number().int().nonnegative(),
      })
      .strict(),
    boats: z
      .object({
        default_definition_id: z.string().min(1),
        definitions: z.record(boatSchema),
      })
      .strict(),
    weapons: z
      .object({
        default_weapon_id: z.string().min(1),
        definitions: z.record(weaponSchema),
      })
      .strict(),
    ammunition: z
      .object({
        default_ammunition_id: z.string().min(1),
        definitions: z.record(ammunitionSchema),
      })
      .strict(),
    projectiles: z
      .object({
        max_active_per_player: z.number().int().positive(),
        max_active_per_room: z.number().int().positive(),
        boundary_multiplier: positive,
      })
      .strict(),
    playground: z
      .object({
        player_damage_enabled: z.boolean(),
        boat_collision_enabled: z.boolean(),
        environmental_targets_enabled: z.boolean(),
        automatic_respawn_enabled: z.boolean(),
      })
      .strict(),
    sailing: z
      .object({
        enabled: z.boolean(),
        default_state: z.enum(["furled", "half", "full"]),
        transition: z
          .object({
            furled_to_half_seconds: positive,
            half_to_full_seconds: positive,
            full_to_half_seconds: positive,
            half_to_furled_seconds: positive,
            minimum_change_interval_seconds: nonNegative,
          })
          .strict(),
        states: z.record(
          z
            .object({
              deployment: z.number().min(0).max(1),
              wind_force_multiplier: nonNegative,
              lateral_force_multiplier: nonNegative,
              steering_multiplier: nonNegative,
              stability_multiplier: nonNegative,
              drag_multiplier: positive,
            })
            .strict(),
        ),
        efficiency: z
          .object({
            direct_tailwind: nonNegative,
            rear_quarter: nonNegative,
            crosswind: nonNegative,
            front_quarter: nonNegative,
            direct_headwind: nonNegative,
            smoothing: z.number().min(0).max(1),
          })
          .strict(),
        physics: z
          .object({
            forward_force_multiplier: nonNegative,
            lateral_force_multiplier: nonNegative,
            yaw_torque_multiplier: nonNegative,
            roll_torque_multiplier: nonNegative,
            maximum_sail_bonus_speed: nonNegative,
            absolute_maximum_speed: positive,
            soft_speed_limit_start: nonNegative,
            headwind_drag_multiplier: positive,
            airborne_force_multiplier: nonNegative,
            shallow_water_force_multiplier: nonNegative,
          })
          .strict(),
        visual: z
          .object({
            maximum_boom_angle_deg: nonNegative,
            boom_smoothing: z.number().min(0).max(1),
            sail_flutter_strength: nonNegative,
            sail_flutter_speed: nonNegative,
            strong_wind_bend_strength: nonNegative,
          })
          .strict(),
      })
      .strict(),
    rowing: z
      .object({
        enabled: z.boolean(),
        stamina_enabled: z.boolean(),
        forward_force: nonNegative,
        reverse_force: nonNegative,
        maximum_forward_speed: positive,
        maximum_reverse_speed: nonNegative,
        force_falloff_start_speed: nonNegative,
        force_at_maximum_speed: z.number().min(0).max(1),
        steering_assistance: nonNegative,
        animation_rate: nonNegative,
      })
      .strict(),
    damage: z
      .object({
        minimum: nonNegative,
        maximum: nonNegative,
        maximum_single_hit: positive,
        direct_multiplier: nonNegative,
        splash_multiplier: nonNegative,
        round_to: positive,
        friendly_fire: z.boolean(),
        environmental_enabled: z.boolean(),
      })
      .strict(),
    collisions: z
      .object({
        boat_radius: nonNegative,
        boat_distance: positive,
        maximum_impulse: positive,
        restitution: nonNegative,
        shoreline_bounce: nonNegative,
        damage_enabled: z.boolean(),
        island_damage: z
          .object({
            enabled: z.boolean(),
            minimum_impact_speed: nonNegative,
            damage_per_speed_unit: nonNegative,
            maximum_damage: nonNegative,
            cooldown_seconds: nonNegative,
            camera_shake_multiplier: nonNegative,
          })
          .strict(),
      })
      .strict(),
    respawn: z
      .object({
        delay_seconds: nonNegative,
        immunity_seconds: nonNegative,
        recovery_cooldown_seconds: nonNegative,
        recovery_immunity_seconds: nonNegative,
      })
      .strict(),
    spawn: z
      .object({
        boundary_margin: nonNegative,
        minimum_island_distance: nonNegative,
        minimum_boat_distance: nonNegative,
      })
      .strict(),
    targets: z
      .object({
        enabled: z.boolean(),
        count: z.number().int().nonnegative(),
        respawn_seconds: nonNegative,
      })
      .strict(),
    rendering: z
      .object({
        target_fps: positive,
        minimum_acceptable_fps: positive,
        dynamic_quality: z.boolean(),
        sample_window_seconds: positive,
        quality_cooldown_seconds: positive,
        default_quality: z.string().min(1),
        performance_overlay: z
          .object({
            enabled: z.boolean(),
            update_interval_ms: z.number().int().positive(),
            smoothing_factor: z.number().min(0).max(1),
            show_fps: z.boolean(),
            show_frame_time: z.boolean(),
            show_rtt: z.boolean(),
          })
          .strict(),
        quality_presets: z.record(qualitySchema),
      })
      .strict(),
    audio: z
      .object({
        enabled: z.boolean(),
        master_volume: z.number().min(0).max(1),
        effects_volume: z.number().min(0).max(1),
        ui_volume: z.number().min(0).max(1),
        spatial_audio: z.boolean(),
        pitch_variation: z.number().min(0).max(1),
        volume_variation: z.number().min(0).max(1),
        maximum_simultaneous_sounds: z.number().int().positive(),
        spatial_attenuation: nonNegative,
      })
      .strict(),
    workshop: z
      .object({
        enable_custom_colors: z.boolean(),
        enable_custom_sail_upload: z.boolean(),
        allowed_file_formats: z
          .array(z.enum(["image/png", "image/jpeg", "image/webp"]))
          .min(1),
        maximum_source_bytes: z.number().int().positive(),
        maximum_processed_bytes: z.number().int().positive(),
        maximum_dimensions: z.number().int().positive(),
        output_dimensions: z.number().int().positive(),
        thumbnail_dimensions: z.number().int().positive(),
        available_fit_modes: z
          .array(z.enum(["COVER", "CONTAIN", "STRETCH", "CENTER_CROP"]))
          .min(1),
        recent_color_count: z.number().int().nonnegative(),
        enable_eyedropper: z.boolean(),
      })
      .strict(),
    upload_server: z
      .object({
        upload_rate_limit: z.number().int().positive(),
        upload_rate_window_seconds: positive,
        upload_count_limit: z.number().int().positive(),
        asset_expiry_seconds: positive,
        temporary_storage_cap_bytes: z.number().int().positive(),
        maximum_concurrent_processing: z.number().int().positive(),
        cleanup_interval_seconds: positive,
      })
      .strict(),
    combat: z
      .object({
        trajectory_segments: z.number().int().positive(),
        trajectory_animation_speed: nonNegative,
        charge_indicator_size: positive,
        charge_indicator_position: z
          .object({ x: finite, y: finite, z: finite })
          .strict(),
        camera_kick: nonNegative,
        shake_strength: nonNegative,
        particle_counts: z.record(z.number().int().nonnegative()),
        trail_lifetime: nonNegative,
        explosion_intensity: nonNegative,
      })
      .strict(),
    ui: z
      .object({
        theme: z.string().min(1),
        show_diagnostics: z.boolean(),
        show_playground_stats: z.boolean(),
        sailing_hud: z
          .object({
            enabled: z.boolean(),
            show_wind_direction: z.boolean(),
            show_relative_wind: z.boolean(),
            show_wind_speed: z.boolean(),
            show_gusts: z.boolean(),
            show_sail_efficiency: z.boolean(),
            show_propulsion_breakdown: z.boolean(),
            show_key_hints: z.boolean(),
          })
          .strict(),
        motion: z
          .object({
            reduced_motion_available: z.boolean(),
            default_reduced_motion: z.boolean(),
          })
          .strict(),
        scale: z
          .object({ default: positive, minimum: positive, maximum: positive })
          .strict(),
      })
      .strict(),
    customization: z
      .object({
        enabled: z.boolean(),
        sail: z
          .object({
            enabled: z.boolean(),
            allow_color: z.boolean(),
            allow_pattern: z.boolean(),
            allow_emblem: z.boolean(),
            allow_rope_color: z.boolean(),
            default_sail_color_id: z.string().min(1),
            default_sail_pattern_id: z.string().min(1),
            default_sail_emblem_id: z.string().min(1),
            default_rope_color_id: z.string().min(1),
            colors: z.array(
              z
                .object({
                  id: z.string().min(1),
                  display_name: z.string().min(1),
                  value: z.number().int().nonnegative(),
                })
                .strict(),
            ),
            patterns: z.array(
              z
                .object({
                  id: z.string().min(1),
                  display_name: z.string().min(1),
                })
                .strict(),
            ),
            emblems: z.array(
              z
                .object({
                  id: z.string().min(1),
                  display_name: z.string().min(1),
                })
                .strict(),
            ),
            rope_colors: z.array(
              z
                .object({
                  id: z.string().min(1),
                  display_name: z.string().min(1),
                  value: z.number().int().nonnegative(),
                })
                .strict(),
            ),
          })
          .strict(),
        default_hull_color_id: z.string().min(1),
        default_secondary_color_id: z.string().min(1),
        default_trim_color_id: z.string().min(1),
        default_hull_pattern_id: z.string().min(1),
        default_emblem_id: z.string().min(1),
        default_weapon_finish_id: z.string().min(1),
        hull_colors: z.array(
          z
            .object({
              id: z.string().min(1),
              display_name: z.string().min(1),
              value: z.number().int().nonnegative(),
            })
            .strict(),
        ),
        secondary_colors: z.array(
          z
            .object({
              id: z.string().min(1),
              display_name: z.string().min(1),
              value: z.number().int().nonnegative(),
            })
            .strict(),
        ),
        trim_colors: z.array(
          z
            .object({
              id: z.string().min(1),
              display_name: z.string().min(1),
              value: z.number().int().nonnegative(),
            })
            .strict(),
        ),
        hull_patterns: z.array(
          z
            .object({ id: z.string().min(1), display_name: z.string().min(1) })
            .strict(),
        ),
        emblems: z.array(
          z
            .object({ id: z.string().min(1), display_name: z.string().min(1) })
            .strict(),
        ),
        weapon_finishes: z.array(
          z
            .object({
              id: z.string().min(1),
              display_name: z.string().min(1),
              value: z.number().int().nonnegative(),
              roughness: z.number().min(0).max(1),
              metalness: z.number().min(0).max(1),
              env_map_intensity: nonNegative,
            })
            .strict(),
        ),
      })
      .strict(),
    feature_flags: z
      .object({
        customization: z.boolean(),
        sailing: z.boolean(),
        wind: z.boolean(),
        rowing: z.boolean(),
        dark_fantasy_ui: z.boolean(),
        sail_customization: z.boolean(),
        advanced_water_visuals: z.boolean(),
        spatial_audio: z.boolean(),
        development_tuning_panel: z.boolean(),
      })
      .strict(),
    diagnostics: z
      .object({
        enabled_in_development: z.boolean(),
        fps_sample_window_seconds: positive,
      })
      .strict(),
    logging: z
      .object({
        level: z.enum(["debug", "info", "warn", "error"]),
        development_only_payloads: z.boolean(),
      })
      .strict(),
    assets: z
      .object({
        hotlinking_allowed: z.boolean(),
        base_path: z.string().min(1),
      })
      .strict(),
    security: z
      .object({
        allowed_origins: z.array(z.string().min(1)),
        rate_limiting_enabled: z.boolean(),
        arbitrary_asset_urls: z.boolean(),
        arbitrary_shader_source: z.boolean(),
      })
      .strict(),
    integrations: z
      .object({
        steam_app_id: z.number().int().nonnegative(),
      })
      .strict(),
    testing: z
      .object({
        deterministic_seed: z.number().int(),
      })
      .strict(),
  })
  .strict();

export const gameConfigSchema = configSchemaBase.superRefine((config, ctx) => {
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
  if (config.map.min_size > config.map.max_size)
    issue(["map", "min_size"], "Map minimum cannot be larger than maximum");
  if (
    config.map.size < config.map.min_size ||
    config.map.size > config.map.max_size
  )
    issue(
      ["map", "size"],
      "Map size must be within the configured minimum and maximum",
    );
  if (config.islands.min_coverage > config.islands.max_coverage)
    issue(
      ["islands", "min_coverage"],
      "Island minimum coverage cannot be larger than maximum",
    );
  if (
    config.islands.coverage < config.islands.min_coverage ||
    config.islands.coverage > config.islands.max_coverage
  )
    issue(
      ["islands", "coverage"],
      "Island coverage must be within the configured minimum and maximum",
    );
  if (!config.map.presets[config.map.default_preset])
    issue(["map", "default_preset"], "Default map preset does not exist");
  if (!config.map.presets[config.map.preset])
    issue(["map", "preset"], "Selected map preset does not exist");
  for (const [id, preset] of Object.entries(config.map.presets))
    if (preset.spawn_distance > preset.size / 2)
      issue(
        ["map", "presets", id, "spawn_distance"],
        "Spawn distance must fit inside the map preset",
      );
  if (!config.ocean.sea_states[config.ocean.default_sea_state])
    issue(
      ["ocean", "default_sea_state"],
      "Default sea-state preset does not exist",
    );
  if (!config.ocean.sea_states[config.ocean.sea_state])
    issue(["ocean", "sea_state"], "Selected sea-state preset does not exist");
  if (!config.wind.presets[config.wind.preset])
    issue(["wind", "preset"], "Selected wind preset does not exist");
  for (const [id, preset] of Object.entries(config.wind.presets)) {
    if (preset.minimum_speed > preset.maximum_speed)
      issue(
        ["wind", "presets", id, "minimum_speed"],
        "Wind minimum speed cannot exceed maximum speed",
      );
    if (preset.direction_variation_deg > 180)
      issue(
        ["wind", "presets", id, "direction_variation_deg"],
        "Wind direction variation must be at most 180 degrees",
      );
  }
  for (const state of ["furled", "half", "full"] as const)
    if (!config.sailing.states[state])
      issue(["sailing", "states"], `Missing sail state ${state}`);
  if (!config.sailing.states[config.sailing.default_state])
    issue(["sailing", "default_state"], "Default sail state does not exist");
  if (
    config.sailing.physics.soft_speed_limit_start >=
    config.sailing.physics.absolute_maximum_speed
  )
    issue(
      ["sailing", "physics", "soft_speed_limit_start"],
      "Soft speed limit must be below absolute maximum speed",
    );
  if (
    config.rowing.maximum_forward_speed >=
    config.sailing.physics.absolute_maximum_speed
  )
    issue(
      ["rowing", "maximum_forward_speed"],
      "Rowing maximum speed must be below absolute maximum speed",
    );
  if (
    config.rowing.maximum_reverse_speed >=
    config.sailing.physics.absolute_maximum_speed
  )
    issue(
      ["rowing", "maximum_reverse_speed"],
      "Rowing maximum speed must be below absolute maximum speed",
    );
  if (!config.boats.definitions[config.boats.default_definition_id])
    issue(["boats", "default_definition_id"], "Default boat ID does not exist");
  if (!config.weapons.definitions[config.weapons.default_weapon_id])
    issue(["weapons", "default_weapon_id"], "Default weapon ID does not exist");
  if (!config.ammunition.definitions[config.ammunition.default_ammunition_id])
    issue(
      ["ammunition", "default_ammunition_id"],
      "Default ammunition ID does not exist",
    );
  if (config.server.max_clients < config.room.max_players)
    issue(
      ["room", "max_players"],
      "Room maximum players cannot exceed networking maximum",
    );
  if (!config.rendering.quality_presets[config.rendering.default_quality])
    issue(
      ["rendering", "default_quality"],
      "Default graphics quality does not exist",
    );
  if (config.workshop.output_dimensions > config.workshop.maximum_dimensions)
    issue(
      ["workshop", "output_dimensions"],
      "Processed sail dimensions cannot exceed decoded dimensions",
    );
  if (config.workshop.thumbnail_dimensions > config.workshop.output_dimensions)
    issue(
      ["workshop", "thumbnail_dimensions"],
      "Sail thumbnail dimensions cannot exceed output dimensions",
    );
  if (
    config.upload_server.temporary_storage_cap_bytes <
    config.workshop.maximum_processed_bytes
  )
    issue(
      ["upload_server", "temporary_storage_cap_bytes"],
      "Temporary storage must fit at least one processed sail image",
    );
  if (config.damage.minimum > config.damage.maximum)
    issue(
      ["damage", "minimum"],
      "Damage minimum cannot be larger than maximum",
    );
  if (
    config.weapons.definitions[config.weapons.default_weapon_id] &&
    !config.weapons.definitions[
      config.weapons.default_weapon_id
    ]!.compatible_ammunition_ids.includes(
      config.ammunition.default_ammunition_id,
    )
  )
    issue(
      ["weapons", "default_weapon_id"],
      "Default weapon does not permit default ammunition",
    );
  for (const [id, weapon] of Object.entries(config.weapons.definitions)) {
    for (const ammoId of weapon.compatible_ammunition_ids)
      if (!config.ammunition.definitions[ammoId])
        issue(
          ["weapons", "definitions", id, "compatible_ammunition_ids"],
          `Ammunition ${ammoId} does not exist`,
        );
    if (weapon.minimum_pitch > weapon.maximum_pitch)
      issue(
        ["weapons", "definitions", id, "minimum_pitch"],
        "Minimum pitch cannot be larger than maximum",
      );
    if (weapon.minimum_charge_seconds > weapon.maximum_charge_seconds)
      issue(
        ["weapons", "definitions", id, "minimum_charge_seconds"],
        "Minimum charge cannot be larger than maximum",
      );
    if (
      weapon.trigger_mode === "CHARGE_RELEASE" &&
      (weapon.minimum_charge_seconds === undefined ||
        weapon.maximum_charge_seconds === undefined)
    )
      issue(
        ["weapons", "definitions", id, "trigger_mode"],
        "CHARGE_RELEASE requires charge bounds",
      );
    if (
      weapon.trigger_mode === "AUTOMATIC" &&
      weapon.rounds_per_second === undefined
    )
      issue(
        ["weapons", "definitions", id, "trigger_mode"],
        "AUTOMATIC requires rounds_per_second",
      );
    if (
      weapon.trigger_mode === "CONTINUOUS" &&
      weapon.continuous_effect_id === undefined
    )
      issue(
        ["weapons", "definitions", id, "trigger_mode"],
        "CONTINUOUS requires continuous_effect_id",
      );
  }
  for (const path of config.room_settings.allowed_overrides) {
    const parts = path.split(".");
    let current: unknown = config;
    for (const part of parts) {
      if (!current || typeof current !== "object" || !(part in current)) {
        issue(
          ["room_settings", "allowed_overrides"],
          `Override path ${path} does not exist`,
        );
        break;
      }
      current = (current as Record<string, unknown>)[part];
    }
  }
  const cosmeticDefaults: Array<[string, string, Array<{ id: string }>]> = [
    [
      "default_hull_color_id",
      config.customization.default_hull_color_id,
      config.customization.hull_colors,
    ],
    [
      "default_secondary_color_id",
      config.customization.default_secondary_color_id,
      config.customization.secondary_colors,
    ],
    [
      "default_trim_color_id",
      config.customization.default_trim_color_id,
      config.customization.trim_colors,
    ],
    [
      "default_hull_pattern_id",
      config.customization.default_hull_pattern_id,
      config.customization.hull_patterns,
    ],
    [
      "default_emblem_id",
      config.customization.default_emblem_id,
      config.customization.emblems,
    ],
    [
      "default_weapon_finish_id",
      config.customization.default_weapon_finish_id,
      config.customization.weapon_finishes,
    ],
  ];
  for (const [path, id, list] of cosmeticDefaults)
    if (!list.some((item) => item.id === id))
      issue(
        ["customization", path],
        `Default cosmetic ID ${id} does not exist`,
      );
  const sailDefaults: Array<[string, string, Array<{ id: string }>]> = [
    [
      "default_sail_color_id",
      config.customization.sail.default_sail_color_id,
      config.customization.sail.colors,
    ],
    [
      "default_sail_pattern_id",
      config.customization.sail.default_sail_pattern_id,
      config.customization.sail.patterns,
    ],
    [
      "default_sail_emblem_id",
      config.customization.sail.default_sail_emblem_id,
      config.customization.sail.emblems,
    ],
    [
      "default_rope_color_id",
      config.customization.sail.default_rope_color_id,
      config.customization.sail.rope_colors,
    ],
  ];
  for (const [path, id, list] of sailDefaults)
    if (!list.some((item) => item.id === id))
      issue(
        ["customization", "sail", path],
        `Default sail cosmetic ID ${id} does not exist`,
      );
  if (
    config.networking.room_code_alphabet.length <
    config.networking.room_code_length
  )
    issue(
      ["networking", "room_code_alphabet"],
      "Room-code alphabet is shorter than the requested code length",
    );
  if (
    Math.abs(
      config.server.fixed_delta_seconds - 1 / config.server.tick_rate_hz,
    ) > 0.001
  )
    issue(
      ["server", "fixed_delta_seconds"],
      "Fixed delta must match the configured tick rate",
    );
});

export type GameConfig = z.infer<typeof gameConfigSchema>;

export interface LoadGameConfigOptions {
  environment: "development" | "production" | "test";
  rootDirectory: string;
  environmentVariables?: Record<string, string | undefined>;
}

type ConfigObject = Record<string, unknown>;
const unsafeKeys = new Set(["__proto__", "prototype", "constructor"]);

function isPlainObject(value: unknown): value is ConfigObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function deepMerge(base: unknown, override: unknown): unknown {
  assertSafeKeys(base);
  assertSafeKeys(override);
  if (isPlainObject(base) && isPlainObject(override)) {
    const result: ConfigObject = { ...base };
    for (const [key, value] of Object.entries(override)) {
      if (unsafeKeys.has(key))
        throw new Error(`Unsafe configuration key: ${key}`);
      result[key] = key in result ? deepMerge(result[key], value) : value;
    }
    return result;
  }
  return override;
}

function assertSafeKeys(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(assertSafeKeys);
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (unsafeKeys.has(key))
      throw new Error(`Unsafe configuration key: ${key}`);
    assertSafeKeys(child);
  }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>))
      deepFreeze(child);
  }
  return value;
}

function parseEnvValue(
  name: string,
  value: string,
  type: "boolean" | "number" | "string",
): boolean | number | string {
  if (type === "string") return value;
  if (type === "number") {
    const number = Number(value);
    if (!Number.isFinite(number))
      throw new Error(
        `Invalid environment variable ${name}: expected a finite number`,
      );
    return number;
  }
  if (value !== "true" && value !== "false")
    throw new Error(
      `Invalid environment variable ${name}: expected true or false`,
    );
  return value === "true";
}

const ENVIRONMENT_MAPPINGS = {
  PORT: ["server", "port", "number"],
  HOST: ["server", "host", "string"],
  LOG_LEVEL: ["logging", "level", "string"],
  METRICS_ENABLED: ["server", "metrics_enabled", "boolean"],
  PLAYGROUND_ENABLED: ["server", "playground_enabled", "boolean"],
  MONITORING_ENABLED: ["server", "monitoring_enabled", "boolean"],
  STEAM_APP_ID: ["integrations", "steam_app_id", "number"],
  ALLOWED_ORIGINS: ["security", "allowed_origins", "string"],
  CLIENT_DIST: ["server", "client_dist", "string"],
} as const;

function applyEnvironmentVariables(
  config: unknown,
  environmentVariables: Record<string, string | undefined>,
): unknown {
  const result = deepMerge({}, config);
  if (!isPlainObject(result))
    throw new Error("Configuration root must be an object");
  for (const [name, [section, key, type]] of Object.entries(
    ENVIRONMENT_MAPPINGS,
  )) {
    const value = environmentVariables[name];
    if (value === undefined) continue;
    const parsed = parseEnvValue(name, value, type);
    const target = result[section];
    if (!isPlainObject(target))
      throw new Error(
        `Invalid configuration at ${section}: expected an object`,
      );
    target[key] =
      name === "ALLOWED_ORIGINS"
        ? value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : parsed;
  }
  return result;
}

async function readYaml(path: string, required: boolean): Promise<unknown> {
  try {
    return parseYaml(await readFileAsync(path, "utf8")) as unknown;
  } catch (error) {
    if (!required && (error as NodeJS.ErrnoException).code === "ENOENT")
      return {};
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to load configuration ${path}: ${message}`);
  }
}

export async function loadGameConfigAsync(
  options: LoadGameConfigOptions,
): Promise<GameConfig> {
  const directory = resolve(options.rootDirectory, "config");
  const defaults = await readYaml(resolve(directory, "default.yaml"), true);
  const environment = await readYaml(
    resolve(directory, `${options.environment}.yaml`),
    false,
  );
  const merged = applyEnvironmentVariables(
    deepMerge(defaults, environment),
    options.environmentVariables ?? {},
  );
  return validateGameConfig(merged, options.environment);
}

export function loadGameConfig(options: LoadGameConfigOptions): GameConfig {
  const directory = resolve(options.rootDirectory, "config");
  const read = (path: string, required: boolean): unknown => {
    try {
      return parseYaml(readFileSync(path, "utf8")) as unknown;
    } catch (error) {
      if (!required && (error as NodeJS.ErrnoException).code === "ENOENT")
        return {};
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Unable to load configuration ${path}: ${message}`);
    }
  };
  const merged = applyEnvironmentVariables(
    deepMerge(
      read(resolve(directory, "default.yaml"), true),
      read(resolve(directory, `${options.environment}.yaml`), false),
    ),
    options.environmentVariables ?? {},
  );
  return validateGameConfig(merged, options.environment);
}

export function validateGameConfig(
  value: unknown,
  environment?: LoadGameConfigOptions["environment"],
): GameConfig {
  const result = gameConfigSchema.safeParse(value);
  if (!result.success) {
    const details = result.error.issues
      .map(
        (issue) =>
          `Invalid configuration at ${issue.path.join(".") || "root"}: ${issue.message}`,
      )
      .join("\n");
    throw new Error(details);
  }
  if (environment && result.data.environment.name !== environment)
    throw new Error(
      `Invalid configuration at environment.name: expected ${environment}`,
    );
  return deepFreeze(result.data);
}

export interface RoomRuntimeConfig {
  map: {
    preset: string;
    size: number;
    island_coverage: number;
    spawn_distance: number;
  };
  ocean: {
    sea_state: string;
    turbulence: number;
    amplitude_multiplier: number;
    speed_multiplier: number;
    seed: number;
  };
  islands: { coverage: number };
  room: { max_players: number };
  playground: GameConfig["playground"];
  server: { tick_rate_hz: number; patch_rate_ms: number };
  wind: {
    preset: string;
    direction_mode: "fixed" | "slow_shifting";
    seed: number;
  };
}

function assertRoomObject(value: unknown): ConfigObject {
  if (!isPlainObject(value))
    throw new Error("Room overrides must be an object");
  return value;
}

export function createRoomConfig(
  baseConfig: GameConfig,
  requestedOverrides: unknown,
): RoomRuntimeConfig {
  const input = assertRoomObject(requestedOverrides ?? {});
  const normalized: ConfigObject = {};
  const set = (path: string, value: unknown) => {
    if (!baseConfig.room_settings.allowed_overrides.includes(path))
      throw new Error(`Room override is not allowed: ${path}`);
    const parts = path.split(".");
    let target = normalized;
    for (const part of parts.slice(0, -1)) {
      const next = target[part];
      if (!isPlainObject(next)) target[part] = {};
      target = target[part] as ConfigObject;
    }
    target[parts.at(-1)!] = value;
  };
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (key === "mapSize") set("map.size", value);
    else if (key === "mapPreset") set("map.preset", value);
    else if (key === "seaState") set("ocean.sea_state", value);
    else if (key === "islandCoverage") set("islands.coverage", value);
    else if (key === "maxPlayers") set("room.max_players", value);
    else if (key === "playerDamageEnabled")
      set("playground.player_damage_enabled", value);
    else if (key === "boatCollisionEnabled")
      set("playground.boat_collision_enabled", value);
    else if (key === "environmentalTargetsEnabled")
      set("playground.environmental_targets_enabled", value);
    else if (key === "automaticRespawnEnabled")
      set("playground.automatic_respawn_enabled", value);
    else if (key === "windPreset") set("wind.preset", value);
    else if (key === "windDirectionMode") set("wind.direction_mode", value);
    else if (key === "turbulence") {
      const numeric =
        typeof value === "number" && Number.isFinite(value) ? value : NaN;
      if (!Number.isFinite(numeric))
        throw new Error("Room override turbulence must be a finite number");
      const seaState = Object.entries(baseConfig.ocean.sea_states).sort(
        ([, first], [, second]) =>
          Math.abs(first.turbulence - numeric) -
          Math.abs(second.turbulence - numeric),
      )[0]?.[0];
      if (!seaState)
        throw new Error(
          "Room override turbulence must match a configured sea-state preset",
        );
      set("ocean.sea_state", seaState);
    } else if (key === "playgroundRules" && isPlainObject(value)) {
      for (const [rule, ruleValue] of Object.entries(value)) {
        const path = {
          playerDamageEnabled: "playground.player_damage_enabled",
          boatCollisionEnabled: "playground.boat_collision_enabled",
          environmentalTargetsEnabled:
            "playground.environmental_targets_enabled",
          automaticRespawnEnabled: "playground.automatic_respawn_enabled",
        }[
          rule as
            | "playerDamageEnabled"
            | "boatCollisionEnabled"
            | "environmentalTargetsEnabled"
            | "automaticRespawnEnabled"
        ];
        if (!path)
          throw new Error(
            `Room override is not allowed: playgroundRules.${rule}`,
          );
        set(path, ruleValue);
      }
    } else if (isPlainObject(value)) {
      for (const [nested, nestedValue] of Object.entries(value))
        set(`${key}.${nested}`, nestedValue);
    } else throw new Error(`Room override is not allowed: ${key}`);
  }
  const map = isPlainObject(normalized.map) ? normalized.map : {};
  const ocean = isPlainObject(normalized.ocean) ? normalized.ocean : {};
  const islands = isPlainObject(normalized.islands) ? normalized.islands : {};
  const room = isPlainObject(normalized.room) ? normalized.room : {};
  const playground = isPlainObject(normalized.playground)
    ? normalized.playground
    : {};
  const wind = isPlainObject(normalized.wind) ? normalized.wind : {};
  if (
    map.size !== undefined &&
    (typeof map.size !== "number" || !Number.isFinite(map.size))
  )
    throw new Error("Room override map.size must be a finite number");
  if (map.preset !== undefined && typeof map.preset !== "string")
    throw new Error("Room override map.preset must be a string");
  if (ocean.sea_state !== undefined && typeof ocean.sea_state !== "string")
    throw new Error("Room override ocean.sea_state must be a string");
  if (
    islands.coverage !== undefined &&
    (typeof islands.coverage !== "number" || !Number.isFinite(islands.coverage))
  )
    throw new Error("Room override islands.coverage must be a finite number");
  if (
    room.max_players !== undefined &&
    (typeof room.max_players !== "number" || !Number.isFinite(room.max_players))
  )
    throw new Error("Room override room.max_players must be a finite number");
  for (const [key, value] of Object.entries(playground))
    if (typeof value !== "boolean")
      throw new Error(`Room override playground.${key} must be a boolean`);
  if (wind.preset !== undefined && typeof wind.preset !== "string")
    throw new Error("Room override wind.preset must be a string");
  if (
    wind.direction_mode !== undefined &&
    wind.direction_mode !== "fixed" &&
    wind.direction_mode !== "slow_shifting"
  )
    throw new Error("Room override wind.direction_mode is invalid");
  const preset =
    typeof map.preset === "string" ? map.preset : baseConfig.map.preset;
  const mapPreset = baseConfig.map.presets[preset];
  if (!mapPreset) throw new Error(`Unknown map preset: ${preset}`);
  const seaState =
    typeof ocean.sea_state === "string"
      ? ocean.sea_state
      : baseConfig.ocean.sea_state;
  const seaPreset = baseConfig.ocean.sea_states[seaState];
  if (!seaPreset) throw new Error(`Unknown sea-state preset: ${seaState}`);
  const windPreset =
    typeof wind.preset === "string" ? wind.preset : baseConfig.wind.preset;
  if (!baseConfig.wind.presets[windPreset])
    throw new Error(`Unknown wind preset: ${windPreset}`);
  const size = Math.min(
    baseConfig.map.max_size,
    Math.max(
      baseConfig.map.min_size,
      typeof map.size === "number" && Number.isFinite(map.size)
        ? map.size
        : mapPreset.size,
    ),
  );
  const coverage = Math.min(
    baseConfig.islands.max_coverage,
    Math.max(
      baseConfig.islands.min_coverage,
      typeof islands.coverage === "number" && Number.isFinite(islands.coverage)
        ? islands.coverage
        : mapPreset.island_coverage,
    ),
  );
  const maxPlayers = Math.round(
    Math.min(
      baseConfig.server.max_clients,
      Math.max(
        1,
        typeof room.max_players === "number" &&
          Number.isFinite(room.max_players)
          ? room.max_players
          : baseConfig.room.max_players,
      ),
    ),
  );
  return deepFreeze({
    map: {
      preset,
      size,
      island_coverage: coverage,
      spawn_distance: Math.min(
        mapPreset.spawn_distance,
        Math.max(0, size / 2 - baseConfig.spawn.boundary_margin),
      ),
    },
    ocean: {
      sea_state: seaState,
      turbulence: seaPreset.turbulence,
      amplitude_multiplier: seaPreset.amplitude_multiplier,
      speed_multiplier: seaPreset.speed_multiplier,
      seed: 0,
    },
    islands: { coverage },
    room: { max_players: maxPlayers },
    playground: {
      player_damage_enabled:
        playground.player_damage_enabled === undefined
          ? baseConfig.playground.player_damage_enabled
          : playground.player_damage_enabled === true,
      boat_collision_enabled:
        playground.boat_collision_enabled === undefined
          ? baseConfig.playground.boat_collision_enabled
          : playground.boat_collision_enabled === true,
      environmental_targets_enabled:
        playground.environmental_targets_enabled === undefined
          ? baseConfig.playground.environmental_targets_enabled
          : playground.environmental_targets_enabled === true,
      automatic_respawn_enabled:
        playground.automatic_respawn_enabled === undefined
          ? baseConfig.playground.automatic_respawn_enabled
          : playground.automatic_respawn_enabled === true,
    },
    server: {
      tick_rate_hz: baseConfig.server.tick_rate_hz,
      patch_rate_ms: baseConfig.server.patch_rate_ms,
    },
    wind: {
      preset: windPreset,
      direction_mode:
        wind.direction_mode === "fixed"
          ? "fixed"
          : wind.direction_mode === "slow_shifting"
            ? "slow_shifting"
            : baseConfig.wind.direction_mode,
      seed: baseConfig.wind.seed,
    },
  });
}

export function withRoomSeed(
  roomConfig: RoomRuntimeConfig,
  seed: number,
): RoomRuntimeConfig {
  return deepFreeze({ ...roomConfig, ocean: { ...roomConfig.ocean, seed } });
}

export interface DamageContext {
  kind: "direct" | "splash" | "collision" | "environmental";
  baseDamage: number;
  distance?: number;
  radius?: number;
  attackerId?: string;
  targetId?: string;
  playerDamageEnabled: boolean;
}

export interface DamageResult {
  amount: number;
  creditedKill: boolean;
}

export function calculateDamage(
  context: DamageContext,
  config: GameConfig["damage"],
): DamageResult {
  const enabled =
    context.kind === "environmental"
      ? config.environmental_enabled
      : context.playerDamageEnabled;
  if (
    !enabled ||
    (context.attackerId &&
      context.targetId === context.attackerId &&
      !config.friendly_fire)
  )
    return { amount: 0, creditedKill: false };
  const falloff =
    context.radius && context.radius > 0 && context.distance !== undefined
      ? Math.max(0, 1 - context.distance / context.radius)
      : 1;
  const multiplier =
    context.kind === "splash"
      ? config.splash_multiplier
      : config.direct_multiplier;
  const amount = Math.min(
    config.maximum_single_hit,
    Math.max(config.minimum, context.baseDamage * falloff * multiplier),
  );
  const rounded = Math.round(amount / config.round_to) * config.round_to;
  return {
    amount: Math.min(config.maximum, Math.max(0, rounded)),
    creditedKill: rounded > 0 && context.kind !== "environmental",
  };
}

export class BoatDefinitionRegistry {
  constructor(private readonly config: GameConfig) {}
  has(id: string) {
    return Boolean(this.config.boats.definitions[id]?.enabled);
  }
  get(id: string) {
    return this.config.boats.definitions[id] ?? this.getDefault();
  }
  getDefault() {
    return this.config.boats.definitions[
      this.config.boats.default_definition_id
    ]!;
  }
  listEnabled() {
    return Object.values(this.config.boats.definitions).filter(
      (definition) => definition.enabled,
    );
  }
}

export class WeaponDefinitionRegistry {
  constructor(private readonly config: GameConfig) {}
  get(id: string) {
    return (
      this.config.weapons.definitions[id] ??
      this.config.weapons.definitions[this.config.weapons.default_weapon_id]!
    );
  }
  isAmmoCompatible(weaponId: string, ammoId: string) {
    return this.get(weaponId).compatible_ammunition_ids.includes(ammoId);
  }
  listEnabled() {
    return Object.values(this.config.weapons.definitions).filter(
      (definition) => definition.enabled,
    );
  }
}

export class AmmunitionDefinitionRegistry {
  constructor(private readonly config: GameConfig) {}
  get(id: string) {
    return (
      this.config.ammunition.definitions[id] ??
      this.config.ammunition.definitions[
        this.config.ammunition.default_ammunition_id
      ]!
    );
  }
  listEnabled() {
    return Object.values(this.config.ammunition.definitions).filter(
      (definition) => definition.enabled,
    );
  }
}

export interface RuntimeBoatDefinition {
  id: string;
  displayName: string;
  maxHealth: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  acceleration: number;
  reverseAcceleration: number;
  drag: number;
  turnRate: number;
  lateralResistance: number;
  turbulenceResistance: number;
  length: number;
  width: number;
  massClass: number;
  handling: {
    mass: number;
    forwardAcceleration: number;
    reverseAcceleration: number;
    maximumForwardSpeed: number;
    maximumReverseSpeed: number;
    forwardDrag: number;
    lateralDrag: number;
    angularDrag: number;
    minimumSteeringAuthority: number;
    maximumSteeringAuthority: number;
    steeringReferenceSpeed: number;
    waveDriftMultiplier: number;
    waveYawMultiplier: number;
    shallowWaterDragMultiplier: number;
    shorelineBounce: number;
    buoyancy: {
      samplePoints: Array<{
        x: number;
        y: number;
        z: number;
        strength: number;
      }>;
      buoyancySpring: number;
      buoyancyDamping: number;
      rotationalSpring: number;
      rotationalDamping: number;
      maximumPitch: number;
      maximumRoll: number;
      waterDrag: number;
      submergedDragMultiplier: number;
    };
    assist: {
      autoStability: number;
      steeringRecovery: number;
      maximumWaveImpulse: number;
      maximumAngularVelocity: number;
      minimumControlAuthority: number;
    };
  };
  sailing: RuntimeBoatSailingDefinition;
}

export interface RuntimeWindPresetDefinition {
  baseSpeed: number;
  minimumSpeed: number;
  maximumSpeed: number;
  directionVariationDeg: number;
  directionChangeSpeed: number;
  gustFrequency: number;
  gustStrength: number;
  gustDurationSeconds: number;
}

export interface RuntimeWindDefinition {
  enabled: boolean;
  preset: string;
  directionMode: "fixed" | "slow_shifting";
  seed: number;
  baseDirectionDeg: number;
  presets: Record<string, RuntimeWindPresetDefinition>;
}

export interface RuntimeSailingDefinition {
  enabled: boolean;
  defaultState: "FURLED" | "HALF" | "FULL";
  transition: {
    furledToHalfSeconds: number;
    halfToFullSeconds: number;
    fullToHalfSeconds: number;
    halfToFurledSeconds: number;
    minimumChangeIntervalSeconds: number;
  };
  states: Record<
    "FURLED" | "HALF" | "FULL",
    {
      deployment: number;
      windForceMultiplier: number;
      lateralForceMultiplier: number;
      steeringMultiplier: number;
      stabilityMultiplier: number;
      dragMultiplier: number;
    }
  >;
  efficiency: {
    directTailwind: number;
    rearQuarter: number;
    crosswind: number;
    frontQuarter: number;
    directHeadwind: number;
    smoothing: number;
  };
  physics: {
    forwardForceMultiplier: number;
    lateralForceMultiplier: number;
    yawTorqueMultiplier: number;
    rollTorqueMultiplier: number;
    maximumSailBonusSpeed: number;
    absoluteMaximumSpeed: number;
    softSpeedLimitStart: number;
    headwindDragMultiplier: number;
    airborneForceMultiplier: number;
    shallowWaterForceMultiplier: number;
  };
  visual: {
    maximumBoomAngleDeg: number;
    boomSmoothing: number;
    sailFlutterStrength: number;
    sailFlutterSpeed: number;
    strongWindBendStrength: number;
  };
}

export interface RuntimeRowingDefinition {
  enabled: boolean;
  staminaEnabled: boolean;
  forwardForce: number;
  reverseForce: number;
  maximumForwardSpeed: number;
  maximumReverseSpeed: number;
  forceFalloffStartSpeed: number;
  forceAtMaximumSpeed: number;
  steeringAssistance: number;
  animationRate: number;
}

export interface RuntimeBoatSailingDefinition {
  supportsSail: boolean;
  sailPower: number;
  sailArea: number;
  crosswindResistance: number;
  windRollResistance: number;
  rowingPowerMultiplier: number;
  sailingSpeedMultiplier: number;
  mastHeight: number;
  sailVisualDefinitionId: string;
}

export interface RuntimeWeaponDefinition {
  id: string;
  displayName: string;
  category: "CANNON" | "MACHINE_GUN" | "FLAMETHROWER" | "GRAPPLING_HOOK";
  triggerMode: z.infer<typeof triggerMode>;
  compatibleAmmunitionIds: string[];
  fireCooldownSeconds: number;
  minimumChargeSeconds: number;
  maximumChargeSeconds: number;
  roundsPerSecond?: number;
  continuousEffectId?: string;
  minimumPower: number;
  maximumPower: number;
  yawSpeed: number;
  pitchSpeed: number;
  minimumPitch: number;
  maximumPitch: number;
  minimumRelativeYaw: number;
  maximumRelativeYaw: number;
  minimumMuzzleSpeed: number;
  maximumMuzzleSpeed: number;
}

export interface RuntimeAmmunitionDefinition {
  id: string;
  displayName: string;
  behavior: "BALLISTIC" | "EXPLOSIVE";
  radius: number;
  gravityScale: number;
  drag: number;
  baseDamage: number;
  splashRadius: number;
  splashDamage: number;
  lifetimeSeconds: number;
  reloadSeconds: number;
  effectId: string;
}

type ConfigBoat = GameConfig["boats"]["definitions"][string];
type ConfigWeapon = GameConfig["weapons"]["definitions"][string];
type ConfigAmmunition = GameConfig["ammunition"]["definitions"][string];

export function toRuntimeBoatDefinition(
  value: ConfigBoat,
): RuntimeBoatDefinition {
  return {
    id: value.id,
    displayName: value.display_name,
    maxHealth: value.max_health,
    maxForwardSpeed: value.max_forward_speed,
    maxReverseSpeed: value.max_reverse_speed,
    acceleration: value.acceleration,
    reverseAcceleration: value.reverse_acceleration,
    drag: value.drag,
    turnRate: value.turn_rate,
    lateralResistance: value.lateral_resistance,
    turbulenceResistance: value.turbulence_resistance,
    length: value.length,
    width: value.width,
    massClass: value.mass_class,
    handling: {
      mass: value.handling.mass,
      forwardAcceleration: value.handling.forward_acceleration,
      reverseAcceleration: value.handling.reverse_acceleration,
      maximumForwardSpeed: value.handling.maximum_forward_speed,
      maximumReverseSpeed: value.handling.maximum_reverse_speed,
      forwardDrag: value.handling.forward_drag,
      lateralDrag: value.handling.lateral_drag,
      angularDrag: value.handling.angular_drag,
      minimumSteeringAuthority: value.handling.minimum_steering_authority,
      maximumSteeringAuthority: value.handling.maximum_steering_authority,
      steeringReferenceSpeed: value.handling.steering_reference_speed,
      waveDriftMultiplier: value.handling.wave_drift_multiplier,
      waveYawMultiplier: value.handling.wave_yaw_multiplier,
      shallowWaterDragMultiplier: value.handling.shallow_water_drag_multiplier,
      shorelineBounce: value.handling.shoreline_bounce,
      buoyancy: {
        samplePoints: value.handling.buoyancy.sample_points,
        buoyancySpring: value.handling.buoyancy.buoyancy_spring,
        buoyancyDamping: value.handling.buoyancy.buoyancy_damping,
        rotationalSpring: value.handling.buoyancy.rotational_spring,
        rotationalDamping: value.handling.buoyancy.rotational_damping,
        maximumPitch: value.handling.buoyancy.maximum_pitch,
        maximumRoll: value.handling.buoyancy.maximum_roll,
        waterDrag: value.handling.buoyancy.water_drag,
        submergedDragMultiplier:
          value.handling.buoyancy.submerged_drag_multiplier,
      },
      assist: {
        autoStability: value.handling.assist.auto_stability,
        steeringRecovery: value.handling.assist.steering_recovery,
        maximumWaveImpulse: value.handling.assist.maximum_wave_impulse,
        maximumAngularVelocity: value.handling.assist.maximum_angular_velocity,
        minimumControlAuthority:
          value.handling.assist.minimum_control_authority,
      },
    },
    sailing: {
      supportsSail: value.sailing.supports_sail,
      sailPower: value.sailing.sail_power,
      sailArea: value.sailing.sail_area,
      crosswindResistance: value.sailing.crosswind_resistance,
      windRollResistance: value.sailing.wind_roll_resistance,
      rowingPowerMultiplier: value.sailing.rowing_power_multiplier,
      sailingSpeedMultiplier: value.sailing.sailing_speed_multiplier,
      mastHeight: value.sailing.mast_height,
      sailVisualDefinitionId: value.sailing.sail_visual_definition_id,
    },
  };
}

export function toRuntimeWeaponDefinition(
  value: ConfigWeapon,
): RuntimeWeaponDefinition {
  return {
    id: value.id,
    displayName: value.display_name,
    category: value.category,
    triggerMode: value.trigger_mode,
    compatibleAmmunitionIds: value.compatible_ammunition_ids,
    fireCooldownSeconds: value.fire_cooldown_seconds,
    minimumChargeSeconds: value.minimum_charge_seconds,
    maximumChargeSeconds: value.maximum_charge_seconds,
    roundsPerSecond: value.rounds_per_second,
    continuousEffectId: value.continuous_effect_id,
    minimumPower: value.minimum_power,
    maximumPower: value.maximum_power,
    yawSpeed: value.yaw_speed,
    pitchSpeed: value.pitch_speed,
    minimumPitch: value.minimum_pitch,
    maximumPitch: value.maximum_pitch,
    minimumRelativeYaw: value.minimum_relative_yaw,
    maximumRelativeYaw: value.maximum_relative_yaw,
    minimumMuzzleSpeed: value.minimum_muzzle_speed,
    maximumMuzzleSpeed: value.maximum_muzzle_speed,
  };
}

export function toRuntimeAmmunitionDefinition(
  value: ConfigAmmunition,
): RuntimeAmmunitionDefinition {
  return {
    id: value.id,
    displayName: value.display_name,
    behavior: value.behavior,
    radius: value.radius,
    gravityScale: value.gravity_scale,
    drag: value.drag,
    baseDamage: value.base_damage,
    splashRadius: value.splash_radius,
    splashDamage: value.splash_damage,
    lifetimeSeconds: value.lifetime_seconds,
    reloadSeconds: value.reload_seconds,
    effectId: value.effect_id,
  };
}

export function toRuntimeWindDefinition(
  config: GameConfig,
): RuntimeWindDefinition {
  return {
    enabled: config.wind.enabled,
    preset: config.wind.preset,
    directionMode: config.wind.direction_mode,
    seed: config.wind.seed,
    baseDirectionDeg: config.wind.base_direction_deg,
    presets: Object.fromEntries(
      Object.entries(config.wind.presets).map(([id, value]) => [
        id,
        {
          baseSpeed: value.base_speed,
          minimumSpeed: value.minimum_speed,
          maximumSpeed: value.maximum_speed,
          directionVariationDeg: value.direction_variation_deg,
          directionChangeSpeed: value.direction_change_speed,
          gustFrequency: value.gust_frequency,
          gustStrength: value.gust_strength,
          gustDurationSeconds: value.gust_duration_seconds,
        },
      ]),
    ),
  };
}

export function toRuntimeSailingDefinition(
  config: GameConfig,
): RuntimeSailingDefinition {
  return {
    enabled: config.sailing.enabled,
    defaultState:
      config.sailing.default_state.toUpperCase() as RuntimeSailingDefinition["defaultState"],
    transition: {
      furledToHalfSeconds: config.sailing.transition.furled_to_half_seconds,
      halfToFullSeconds: config.sailing.transition.half_to_full_seconds,
      fullToHalfSeconds: config.sailing.transition.full_to_half_seconds,
      halfToFurledSeconds: config.sailing.transition.half_to_furled_seconds,
      minimumChangeIntervalSeconds:
        config.sailing.transition.minimum_change_interval_seconds,
    },
    states: Object.fromEntries(
      Object.entries(config.sailing.states).map(([id, value]) => [
        id.toUpperCase(),
        {
          deployment: value.deployment,
          windForceMultiplier: value.wind_force_multiplier,
          lateralForceMultiplier: value.lateral_force_multiplier,
          steeringMultiplier: value.steering_multiplier,
          stabilityMultiplier: value.stability_multiplier,
          dragMultiplier: value.drag_multiplier,
        },
      ]),
    ) as RuntimeSailingDefinition["states"],
    efficiency: {
      directTailwind: config.sailing.efficiency.direct_tailwind,
      rearQuarter: config.sailing.efficiency.rear_quarter,
      crosswind: config.sailing.efficiency.crosswind,
      frontQuarter: config.sailing.efficiency.front_quarter,
      directHeadwind: config.sailing.efficiency.direct_headwind,
      smoothing: config.sailing.efficiency.smoothing,
    },
    physics: {
      forwardForceMultiplier: config.sailing.physics.forward_force_multiplier,
      lateralForceMultiplier: config.sailing.physics.lateral_force_multiplier,
      yawTorqueMultiplier: config.sailing.physics.yaw_torque_multiplier,
      rollTorqueMultiplier: config.sailing.physics.roll_torque_multiplier,
      maximumSailBonusSpeed: config.sailing.physics.maximum_sail_bonus_speed,
      absoluteMaximumSpeed: config.sailing.physics.absolute_maximum_speed,
      softSpeedLimitStart: config.sailing.physics.soft_speed_limit_start,
      headwindDragMultiplier: config.sailing.physics.headwind_drag_multiplier,
      airborneForceMultiplier: config.sailing.physics.airborne_force_multiplier,
      shallowWaterForceMultiplier:
        config.sailing.physics.shallow_water_force_multiplier,
    },
    visual: {
      maximumBoomAngleDeg: config.sailing.visual.maximum_boom_angle_deg,
      boomSmoothing: config.sailing.visual.boom_smoothing,
      sailFlutterStrength: config.sailing.visual.sail_flutter_strength,
      sailFlutterSpeed: config.sailing.visual.sail_flutter_speed,
      strongWindBendStrength: config.sailing.visual.strong_wind_bend_strength,
    },
  };
}

export function toRuntimeRowingDefinition(
  config: GameConfig,
): RuntimeRowingDefinition {
  return {
    enabled: config.rowing.enabled,
    staminaEnabled: config.rowing.stamina_enabled,
    forwardForce: config.rowing.forward_force,
    reverseForce: config.rowing.reverse_force,
    maximumForwardSpeed: config.rowing.maximum_forward_speed,
    maximumReverseSpeed: config.rowing.maximum_reverse_speed,
    forceFalloffStartSpeed: config.rowing.force_falloff_start_speed,
    forceAtMaximumSpeed: config.rowing.force_at_maximum_speed,
    steeringAssistance: config.rowing.steering_assistance,
    animationRate: config.rowing.animation_rate,
  };
}

export function createPublicConfig(config: GameConfig): PublicGameConfig {
  return {
    gameVersion: config.game.version,
    protocolVersion: config.game.protocol_version,
    features: {
      customization: config.feature_flags.customization,
      sailing: config.feature_flags.sailing,
      wind: config.feature_flags.wind,
      rowing: config.feature_flags.rowing,
      darkFantasyUi: config.feature_flags.dark_fantasy_ui,
      sailCustomization: config.feature_flags.sail_customization,
      advancedWaterVisuals: config.feature_flags.advanced_water_visuals,
      spatialAudio: config.feature_flags.spatial_audio,
    },
    networking: {
      inputSendRateHz: config.networking.input_send_rate_hz,
      aimSendRateHz: config.networking.aim_send_rate_hz,
      interpolationDelayMs: config.networking.interpolation_delay_ms,
    },
    environment: {
      boundaryCoastlineWidth: config.environment.boundary_coastline_width,
      coastlineVariation: config.environment.coastline_variation,
      beachWidth: config.environment.beach_width,
      wetSandWidth: config.environment.wet_sand_width,
      shallowWaterWidth: config.environment.shallow_water_width,
      outerLandHeight: config.environment.outer_land_height,
      atmosphericFadeDistance: config.environment.atmospheric_fade_distance,
      islandHeightScale: config.environment.island_height_scale,
      islandSlope: config.environment.island_slope,
      terrainNoise: config.environment.terrain_noise,
      vegetationDensity: config.environment.vegetation_density,
      rockDensity: config.environment.rock_density,
    },
    map: {
      minimumSize: config.map.min_size,
      maximumSize: config.map.max_size,
      presets: Object.fromEntries(
        Object.entries(config.map.presets).map(([id, preset]) => [
          id,
          { size: preset.size, islandCoverage: preset.island_coverage },
        ]),
      ),
    },
    ocean: {
      seaStates: Object.fromEntries(
        Object.entries(config.ocean.sea_states).map(([id, state]) => [
          id,
          {
            turbulence: state.turbulence,
            amplitudeMultiplier: state.amplitude_multiplier,
            speedMultiplier: state.speed_multiplier,
          },
        ]),
      ),
      physics: {
        seaLevel: config.ocean.physics.sea_level,
        components: config.ocean.physics.components.map((component) => ({
          directionX: component.direction_x,
          directionZ: component.direction_z,
          amplitude: component.amplitude,
          wavelength: component.wavelength,
          speed: component.speed,
          steepness: component.steepness,
          phase: component.phase,
        })),
      },
      visual: {
        deepColor: config.ocean.visual.deep_color,
        shallowColor: config.ocean.visual.shallow_color,
        horizonColor: config.ocean.visual.horizon_color,
        absorption: config.ocean.visual.absorption,
        transparency: config.ocean.visual.transparency,
        fresnelStrength: config.ocean.visual.fresnel_strength,
        refractionStrength: config.ocean.visual.refraction_strength,
        sunReflection: config.ocean.visual.sun_reflection,
        crestFoam: config.ocean.visual.crest_foam,
        shorelineFoam: config.ocean.visual.shoreline_foam,
        causticIntensity: config.ocean.visual.caustic_intensity,
        seabedDepth: config.ocean.visual.seabed_depth,
        seabedShallowColor: config.ocean.visual.seabed_shallow_color,
        seabedDeepColor: config.ocean.visual.seabed_deep_color,
        targetGeometrySegments: config.ocean.visual.target_geometry_segments,
      },
    },
    sky: {
      zenithColor: config.sky.zenith_color,
      horizonColor: config.sky.horizon_color,
      sunColor: config.sky.sun_color,
      sunElevation: config.sky.sun_elevation,
      sunDiskDegrees: config.sky.sun_disk_degrees,
      sunHaloDegrees: config.sky.sun_halo_degrees,
      sunDiskStrength: config.sky.sun_disk_strength,
      sunHaloStrength: config.sky.sun_halo_strength,
      cloudCoverage: config.sky.cloud_coverage,
      cloudSpeed: config.sky.cloud_speed,
      cloudScale: config.sky.cloud_scale,
      cloudShadowStrength: config.sky.cloud_shadow_strength,
      stormMultiplier: config.sky.storm_multiplier,
    },
    boatVisual: {
      scale: config.boat_visual.scale,
      waterlineOffset: config.boat_visual.waterline_offset,
      wakeStrength: config.boat_visual.wake_strength,
      sprayStrength: config.boat_visual.spray_strength,
      sailBillow: config.boat_visual.sail_billow,
      sailFlutter: config.boat_visual.sail_flutter,
      sailLuff: config.boat_visual.sail_luff,
      boomLimitDegrees: config.boat_visual.boom_limit_degrees,
      clothSubdivisions: config.boat_visual.cloth_subdivisions,
    },
    menuPreview: {
      enabled: config.menu_preview.enabled,
      renderScale: config.menu_preview.render_scale,
      maximumPixelRatio: config.menu_preview.maximum_pixel_ratio,
      oceanResolution: config.menu_preview.ocean_resolution,
      previewWorldSize: config.menu_preview.preview_world_size,
      oceanSeed: config.menu_preview.ocean_seed,
      boat: {
        anchoredMode: config.menu_preview.boat.anchored_mode,
        maximumDriftDistance: config.menu_preview.boat.maximum_drift_distance,
        returnSpring: config.menu_preview.boat.return_spring,
        verticalResponse: config.menu_preview.boat.vertical_response,
        angularResponse: config.menu_preview.boat.angular_response,
        maximumPitchDegrees: config.menu_preview.boat.maximum_pitch_degrees,
        maximumRollDegrees: config.menu_preview.boat.maximum_roll_degrees,
      },
      camera: {
        minimumDistance: config.menu_preview.camera.minimum_distance,
        maximumDistance: config.menu_preview.camera.maximum_distance,
        defaultDistance: config.menu_preview.camera.default_distance,
        targetHeight: config.menu_preview.camera.target_height,
        followResponse: config.menu_preview.camera.follow_response,
        waveInfluence: config.menu_preview.camera.wave_influence,
      },
      transitions: {
        seaStateBlendSeconds:
          config.menu_preview.transitions.sea_state_blend_seconds,
        windBlendSeconds: config.menu_preview.transitions.wind_blend_seconds,
        sailBlendSeconds: config.menu_preview.transitions.sail_blend_seconds,
      },
      effects: {
        foam: config.menu_preview.effects.foam,
        spray: config.menu_preview.effects.spray,
        wake: config.menu_preview.effects.wake,
        maximumParticles: config.menu_preview.effects.maximum_particles,
      },
      performance: {
        hiddenTabFps: config.menu_preview.performance.hidden_tab_fps,
        reducedMotionFps: config.menu_preview.performance.reduced_motion_fps,
        normalFps: config.menu_preview.performance.normal_fps,
      },
    },
    wind: toRuntimeWindDefinition(config),
    sailing: toRuntimeSailingDefinition(config),
    rowing: toRuntimeRowingDefinition(config),
    boats: {
      defaultDefinitionId: config.boats.default_definition_id,
      definitions: Object.fromEntries(
        Object.entries(config.boats.definitions)
          .filter(([, value]) => value.enabled)
          .map(([id, value]) => [id, toRuntimeBoatDefinition(value)]),
      ),
    },
    weapons: {
      defaultWeaponId: config.weapons.default_weapon_id,
      definitions: Object.fromEntries(
        Object.entries(config.weapons.definitions)
          .filter(([, value]) => value.enabled)
          .map(([id, value]) => [id, toRuntimeWeaponDefinition(value)]),
      ),
    },
    ammunition: {
      defaultAmmunitionId: config.ammunition.default_ammunition_id,
      definitions: Object.fromEntries(
        Object.entries(config.ammunition.definitions)
          .filter(([, value]) => value.enabled)
          .map(([id, value]) => [id, toRuntimeAmmunitionDefinition(value)]),
      ),
    },
    rendering: {
      targetFps: config.rendering.target_fps,
      minimumAcceptableFps: config.rendering.minimum_acceptable_fps,
      dynamicQuality: config.rendering.dynamic_quality,
      sampleWindowSeconds: config.rendering.sample_window_seconds,
      qualityCooldownSeconds: config.rendering.quality_cooldown_seconds,
      defaultQuality: config.rendering.default_quality,
      performanceOverlay: {
        enabled: config.rendering.performance_overlay.enabled,
        updateIntervalMs:
          config.rendering.performance_overlay.update_interval_ms,
        smoothingFactor: config.rendering.performance_overlay.smoothing_factor,
        showFps: config.rendering.performance_overlay.show_fps,
        showFrameTime: config.rendering.performance_overlay.show_frame_time,
        showRtt: config.rendering.performance_overlay.show_rtt,
      },
      qualityPresets: Object.fromEntries(
        Object.entries(config.rendering.quality_presets).map(([id, preset]) => [
          id,
          {
            pixelRatio: preset.pixel_ratio,
            shadows: preset.shadows,
            effects: preset.effects,
            caustics: preset.caustics,
            waterSegments: preset.water_segments,
            crestFoam: preset.crest_foam,
          },
        ]),
      ),
    },
    collisions: {
      cameraShakeMultiplier:
        config.collisions.island_damage.camera_shake_multiplier,
    },
    audio: {
      enabled: config.audio.enabled,
      masterVolume: config.audio.master_volume,
      effectsVolume: config.audio.effects_volume,
      uiVolume: config.audio.ui_volume,
      spatialAudio: config.audio.spatial_audio,
      pitchVariation: config.audio.pitch_variation,
      volumeVariation: config.audio.volume_variation,
      maximumSimultaneousSounds: config.audio.maximum_simultaneous_sounds,
      spatialAttenuation: config.audio.spatial_attenuation,
    },
    workshop: {
      enableCustomColors: config.workshop.enable_custom_colors,
      enableCustomSailUpload: config.workshop.enable_custom_sail_upload,
      allowedFileFormats: [...config.workshop.allowed_file_formats],
      maximumSourceBytes: config.workshop.maximum_source_bytes,
      maximumProcessedBytes: config.workshop.maximum_processed_bytes,
      maximumDimensions: config.workshop.maximum_dimensions,
      outputDimensions: config.workshop.output_dimensions,
      thumbnailDimensions: config.workshop.thumbnail_dimensions,
      availableFitModes: [...config.workshop.available_fit_modes],
      recentColorCount: config.workshop.recent_color_count,
      enableEyedropper: config.workshop.enable_eyedropper,
    },
    uploadServer: {
      uploadRateLimit: config.upload_server.upload_rate_limit,
      uploadRateWindowSeconds: config.upload_server.upload_rate_window_seconds,
      uploadCountLimit: config.upload_server.upload_count_limit,
      assetExpirySeconds: config.upload_server.asset_expiry_seconds,
      temporaryStorageCapBytes:
        config.upload_server.temporary_storage_cap_bytes,
      maximumConcurrentProcessing:
        config.upload_server.maximum_concurrent_processing,
      cleanupIntervalSeconds: config.upload_server.cleanup_interval_seconds,
    },
    combat: {
      trajectorySegments: config.combat.trajectory_segments,
      trajectoryAnimationSpeed: config.combat.trajectory_animation_speed,
      chargeIndicatorSize: config.combat.charge_indicator_size,
      chargeIndicatorPosition: { ...config.combat.charge_indicator_position },
      cameraKick: config.combat.camera_kick,
      shakeStrength: config.combat.shake_strength,
      particleCounts: { ...config.combat.particle_counts },
      trailLifetime: config.combat.trail_lifetime,
      explosionIntensity: config.combat.explosion_intensity,
    },
    ui: { ...config.ui },
    customization: {
      hullColors: config.customization.hull_colors.map(
        ({ id, display_name, value }) => ({
          id,
          displayName: display_name,
          value,
        }),
      ),
      secondaryColors: config.customization.secondary_colors.map(
        ({ id, display_name, value }) => ({
          id,
          displayName: display_name,
          value,
        }),
      ),
      trimColors: config.customization.trim_colors.map(
        ({ id, display_name, value }) => ({
          id,
          displayName: display_name,
          value,
        }),
      ),
      hullPatterns: config.customization.hull_patterns.map(
        ({ id, display_name }) => ({ id, displayName: display_name }),
      ),
      emblems: config.customization.emblems.map(({ id, display_name }) => ({
        id,
        displayName: display_name,
      })),
      weaponFinishes: config.customization.weapon_finishes.map(
        ({
          id,
          display_name,
          value,
          roughness,
          metalness,
          env_map_intensity,
        }) => ({
          id,
          displayName: display_name,
          value,
          roughness,
          metalness,
          envMapIntensity: env_map_intensity,
        }),
      ),
      sailColors: config.customization.sail.colors.map(
        ({ id, display_name, value }) => ({
          id,
          displayName: display_name,
          value,
        }),
      ),
      sailPatterns: config.customization.sail.patterns.map(
        ({ id, display_name }) => ({ id, displayName: display_name }),
      ),
      sailEmblems: config.customization.sail.emblems.map(
        ({ id, display_name }) => ({ id, displayName: display_name }),
      ),
      ropeColors: config.customization.sail.rope_colors.map(
        ({ id, display_name, value }) => ({
          id,
          displayName: display_name,
          value,
        }),
      ),
    },
  };
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, child]) => `${JSON.stringify(key)}:${stableStringify(child)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

export function createPublicConfigResponse(
  config: GameConfig,
): PublicConfigResponse {
  const publicConfig = createPublicConfig(config);
  const serialized = stableStringify(publicConfig);
  return {
    configVersion: config.config_version,
    gameVersion: config.game.version,
    protocolVersion: config.game.protocol_version,
    checksum: createHash("sha256").update(serialized).digest("hex"),
    config: publicConfig,
  };
}

export type { PublicConfigResponse, PublicGameConfig } from "./public.js";
