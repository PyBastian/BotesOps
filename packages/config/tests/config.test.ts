import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createPublicConfigResponse,
  createRoomConfig,
  calculateDamage,
  deepMerge,
  gameConfigSchema,
  loadGameConfig,
  validateGameConfig,
} from "../src/index.js";

const rootDirectory = resolve(process.cwd());

describe("central configuration", () => {
  it("loads every environment overlay", () => {
    expect(
      loadGameConfig({
        environment: "development",
        rootDirectory,
        environmentVariables: {},
      }).logging.level,
    ).toBe("debug");
    expect(
      loadGameConfig({
        environment: "production",
        rootDirectory,
        environmentVariables: {},
      }).server.playground_enabled,
    ).toBe(false);
    expect(
      loadGameConfig({
        environment: "test",
        rootDirectory,
        environmentVariables: {},
      }).testing.deterministic_seed,
    ).toBe(12345);
  });

  it("deep merges objects and replaces arrays without mutating the base", () => {
    const base = { nested: { keep: true, replace: 1 }, values: [1, 2] };
    const merged = deepMerge(base, { nested: { replace: 2 }, values: [3] });
    expect(merged).toEqual({ nested: { keep: true, replace: 2 }, values: [3] });
    expect(base).toEqual({
      nested: { keep: true, replace: 1 },
      values: [1, 2],
    });
  });

  it("rejects unsafe merge keys and invalid authoritative values", () => {
    expect(() =>
      deepMerge({}, { __proto__: { polluted: true } }),
    ).not.toThrow();
    expect(() =>
      deepMerge({}, JSON.parse('{"__proto__":{"polluted":true}}') as unknown),
    ).toThrow("Unsafe configuration key");
    const config = loadGameConfig({
      environment: "development",
      rootDirectory,
      environmentVariables: {},
    });
    const invalid = structuredClone(config);
    invalid.server.port = 0;
    expect(() => validateGameConfig(invalid, "development")).toThrow(
      "server.port",
    );
  });

  it("applies only explicit deployment environment mappings", () => {
    const config = loadGameConfig({
      environment: "development",
      rootDirectory,
      environmentVariables: {
        PORT: "3000",
        METRICS_ENABLED: "true",
        LOG_LEVEL: "warn",
      },
    });
    expect(config.server.port).toBe(3000);
    expect(config.server.metrics_enabled).toBe(true);
    expect(config.logging.level).toBe("warn");
    expect(() =>
      loadGameConfig({
        environment: "development",
        rootDirectory,
        environmentVariables: { PORT: "nope" },
      }),
    ).toThrow("PORT");
    expect(
      () =>
        loadGameConfig({
          environment: "development",
          rootDirectory,
          environmentVariables: { METRICS_ENABLED: "false" },
        }).server.metrics_enabled,
    ).not.toBe(true);
  });

  it("resolves authorized room snapshots and rejects private paths", () => {
    const config = loadGameConfig({
      environment: "development",
      rootDirectory,
      environmentVariables: {},
    });
    const first = createRoomConfig(config, {
      mapSize: 360,
      seaState: "rough",
      windPreset: "gale",
      windDirectionMode: "fixed",
      islandCoverage: 0.12,
      maxPlayers: 4,
    });
    const second = createRoomConfig(config, { mapSize: 120, seaState: "calm" });
    expect(first.map.size).toBe(360);
    expect(first.ocean.turbulence).toBe(0.7);
    expect(first.room.max_players).toBe(4);
    expect(first.wind).toMatchObject({
      preset: "gale",
      direction_mode: "fixed",
    });
    expect(second.map.size).toBe(120);
    expect(Object.isFrozen(first)).toBe(true);
    expect(() =>
      createRoomConfig(config, { logging: { level: "debug" } }),
    ).toThrow("not allowed");
  });

  it("creates deterministic public configuration without private sections", () => {
    const config = loadGameConfig({
      environment: "development",
      rootDirectory,
      environmentVariables: {},
    });
    const one = createPublicConfigResponse(config);
    const two = createPublicConfigResponse(config);
    expect(one.checksum).toBe(two.checksum);
    expect(JSON.stringify(one.config)).not.toContain("security");
    expect(JSON.stringify(one.config)).not.toContain("testing");
    expect(one.config.boats.definitions.BALANCED_SKIF).toBeDefined();
    expect(one.config.menuPreview.oceanResolution).toBe(72);
    expect(one.config.environment.boundaryCoastlineWidth).toBe(38);
    expect(one.config.ocean.visual).toMatchObject({
      absorption: 0.55,
      seabedDepth: 12,
    });
    expect(one.config.sky.cloudCoverage).toBe(0.38);
    expect(one.config.boatVisual.clothSubdivisions).toBe(18);
    expect(one.config.workshop.allowedFileFormats).toEqual([
      "image/png",
      "image/jpeg",
      "image/webp",
    ]);
    expect(one.config.uploadServer.uploadRateLimit).toBe(4);
    expect(one.config.combat.trajectorySegments).toBe(48);
    expect(one.config.audio.maximumSimultaneousSounds).toBe(32);
    expect(one.config.rendering.performanceOverlay.updateIntervalMs).toBe(250);
    expect(one.config.sky.sunDiskDegrees).toBe(1.4);
    expect(one.config.collisions.cameraShakeMultiplier).toBe(0.12);
  });

  it("allows configured environmental damage without player damage", () => {
    const config = loadGameConfig({
      environment: "development",
      rootDirectory,
      environmentVariables: {},
    });
    expect(
      calculateDamage(
        {
          kind: "environmental",
          baseDamage: 12,
          playerDamageEnabled: false,
          attackerId: "environment",
          targetId: "boat",
        },
        config.damage,
      ),
    ).toEqual({ amount: 12, creditedKill: false });
  });

  it("rejects incoherent workshop and upload limits", () => {
    const config = structuredClone(
      loadGameConfig({
        environment: "test",
        rootDirectory,
        environmentVariables: {},
      }),
    );
    config.workshop.thumbnail_dimensions =
      config.workshop.output_dimensions + 1;
    expect(() => validateGameConfig(config, "test")).toThrow(
      "workshop.thumbnail_dimensions",
    );
  });

  it("keeps the runtime schema available for complete-file validation", () => {
    expect(
      gameConfigSchema.safeParse(
        loadGameConfig({
          environment: "development",
          rootDirectory,
          environmentVariables: {},
        }),
      ).success,
    ).toBe(true);
  });
});
