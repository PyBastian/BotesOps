import { describe, expect, it } from "vitest";
import {
  BASIC_CANNON,
  PROJECTILES,
  circleHitsBoat,
  projectileHitsBoat,
  createOceanConfig,
  sampleWaveIntensity,
  projectileStep,
  sampleOceanSurface,
  simulateBoat,
  splashDamage,
  validateAmmo,
  validateBoatInput,
  validateWeaponAim,
  validateTrigger,
  validateNavalSettings,
  DEFAULT_PLAYGROUND_RULES,
  calculateWeaponAimTarget,
  stepWeaponAim,
  calculateWindState,
  calculateSailDeployment,
  calculateSailEfficiency,
  calculateSailForwardForce,
  calculateSoftSpeedLimit,
  BOATS,
} from "../src/index";
import type { SailingDefinition, WindSimulationDefinition } from "../src/index";
describe("ocean", () => {
  it("is deterministic, finite and normalized", () => {
    const config = createOceanConfig(42, 0.7),
      a = sampleOceanSurface(12, -7, 3.2, config),
      b = sampleOceanSurface(12, -7, 3.2, config);
    expect(a).toEqual(b);
    expect(Object.values(a).every(Number.isFinite)).toBe(true);
    expect(Math.hypot(a.normalX, a.normalY, a.normalZ)).toBeCloseTo(1, 5);
  });
  it("scales with turbulence", () =>
    expect(createOceanConfig(1, 1).components[0]!.amplitude).toBeGreaterThan(
      createOceanConfig(1, 0).components[0]!.amplitude,
    ));
  it("changes surface conditions across the same water section", () => {
    const config = createOceanConfig(42, 0.8);
    const near = sampleOceanSurface(0, 0, 2.5, config);
    const far = sampleOceanSurface(47, -31, 2.5, config);
    expect(near.height).not.toBe(far.height);
    expect(near.horizontalVelocityX).not.toBe(far.horizontalVelocityX);
  });

  it("creates deterministic calm and chaotic wave regions", () => {
    const values = [-120, -60, 0, 60, 120].flatMap((x) =>
      [-120, -60, 0, 60, 120].map((z) => sampleWaveIntensity(x, z, 42, 0.8)),
    );
    expect(sampleWaveIntensity(12, -7, 42, 0.8)).toBe(
      sampleWaveIntensity(12, -7, 42, 0.8),
    );
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.25);
    expect(values.every((value) => value >= 0.5 && value <= 1.5)).toBe(true);
  });
});
describe("arcade sailing", () => {
  const windDefinition: WindSimulationDefinition = {
    seed: 77,
    baseDirectionDeg: 0,
    directionMode: "slow_shifting",
    preset: {
      baseSpeed: 6,
      minimumSpeed: 3,
      maximumSpeed: 10,
      directionVariationDeg: 25,
      directionChangeSpeed: 0.03,
      gustFrequency: 0.2,
      gustStrength: 0.4,
      gustDurationSeconds: 2,
    },
  };
  const sailing: SailingDefinition = {
    enabled: true,
    defaultState: "FURLED",
    transition: {
      furledToHalfSeconds: 1,
      halfToFullSeconds: 1,
      fullToHalfSeconds: 1,
      halfToFurledSeconds: 1,
      minimumChangeIntervalSeconds: 0.2,
    },
    states: {
      FURLED: {
        deployment: 0,
        windForceMultiplier: 0,
        lateralForceMultiplier: 0,
        steeringMultiplier: 0.8,
        stabilityMultiplier: 1,
        dragMultiplier: 1,
      },
      HALF: {
        deployment: 0.5,
        windForceMultiplier: 0.8,
        lateralForceMultiplier: 0.7,
        steeringMultiplier: 0.9,
        stabilityMultiplier: 0.8,
        dragMultiplier: 1.05,
      },
      FULL: {
        deployment: 1,
        windForceMultiplier: 1,
        lateralForceMultiplier: 1,
        steeringMultiplier: 0.75,
        stabilityMultiplier: 0.6,
        dragMultiplier: 1.1,
      },
    },
    efficiency: {
      directTailwind: 1,
      rearQuarter: 0.8,
      crosswind: 0.6,
      frontQuarter: 0.2,
      directHeadwind: -0.25,
      smoothing: 0.2,
    },
    physics: {
      forwardForceMultiplier: 1,
      lateralForceMultiplier: 1,
      yawTorqueMultiplier: 0.02,
      rollTorqueMultiplier: 0.01,
      maximumSailBonusSpeed: 8,
      absoluteMaximumSpeed: 22,
      softSpeedLimitStart: 17,
      headwindDragMultiplier: 1.5,
      airborneForceMultiplier: 0.2,
      shallowWaterForceMultiplier: 0.65,
    },
  };

  it("keeps wind and gusts deterministic and bounded", () => {
    const first = calculateWindState(windDefinition, 4.5);
    expect(calculateWindState(windDefinition, 4.5)).toEqual(first);
    expect(first.speed).toBeGreaterThanOrEqual(3);
    expect(first.speed).toBeLessThanOrEqual(10);
    expect(first.gustMultiplier).toBeGreaterThanOrEqual(1);
    expect(first.gustMultiplier).toBeLessThanOrEqual(1.4);
  });

  it("transitions sail deployment and favors a tailwind", () => {
    const transition = calculateSailDeployment(
      {
        currentState: "FURLED",
        targetState: "HALF",
        deployment: 0,
        transitionStartedAtTick: 0,
      },
      0.5,
      sailing,
    );
    expect(transition.currentState).toBe("FURLED");
    expect(transition.deployment).toBeCloseTo(0.25);
    expect(calculateSailEfficiency(0, sailing.efficiency)).toBeGreaterThan(
      calculateSailEfficiency(Math.PI, sailing.efficiency),
    );
    const force = calculateSailForwardForce(
      {
        directionX: 0,
        directionZ: 1,
        speed: 8,
        gustMultiplier: 1,
        simulationTime: 0,
      },
      0,
      1,
      "FULL",
      BOATS.BALANCED_SKIF.sailing,
      sailing,
    );
    expect(force).toBeGreaterThan(0);
    expect(calculateSoftSpeedLimit(20, sailing.physics)).toBeLessThan(1);
  });
});
describe("naval movement", () => {
  const initial = {
      x: 0,
      y: 0.5,
      z: 0,
      velocityX: 0,
      velocityY: 0,
      velocityZ: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      yawVelocity: 0,
      pitchVelocity: 0,
      rollVelocity: 0,
      linearSpeed: 0,
      angularSpeed: 0,
      throttle: 0,
      steering: 0,
      grounded: false,
      inShallowWater: false,
    },
    ocean = createOceanConfig(2, 0.4);
  it("accelerates, drags, turns and reverses", () => {
    let boat = simulateBoat(
      initial,
      { throttle: 1, steering: 0 },
      0.1,
      300,
      ocean,
      0,
    );
    expect(boat.linearSpeed).toBeGreaterThan(0);
    boat = simulateBoat(
      boat,
      { throttle: 0, steering: 1 },
      0.1,
      300,
      ocean,
      0.1,
    );
    expect(boat.yaw).not.toBe(0);
    const slowed = simulateBoat(
      boat,
      { throttle: 0, steering: 0 },
      1,
      300,
      ocean,
      1,
    );
    expect(slowed.linearSpeed).toBeLessThan(boat.linearSpeed);
    let reverse = initial;
    for (let i = 0; i < 30; i++)
      reverse = simulateBoat(
        reverse,
        { throttle: -1, steering: 0 },
        0.1,
        300,
        ocean,
        i / 10,
      );
    expect(reverse.linearSpeed).toBeLessThan(0);
  });
  it("clamps map, pitch and roll", () => {
    const b = simulateBoat(
      { ...initial, x: 149, z: 149, linearSpeed: 15 },
      { throttle: 1, steering: 1 },
      1,
      300,
      ocean,
      5,
    );
    expect(Math.abs(b.x)).toBeLessThanOrEqual(148);
    expect(Math.abs(b.pitch)).toBeLessThanOrEqual(0.22);
    expect(Math.abs(b.roll)).toBeLessThanOrEqual(0.3);
  });
  it("preserves momentum, lateral drift and bounded rough-water motion", () => {
    const drift = simulateBoat(
      { ...initial, velocityX: 4, velocityZ: 10, linearSpeed: 10 },
      { throttle: 1, steering: 1 },
      0.1,
      300,
      ocean,
      2,
    );
    const forward = { x: Math.sin(drift.yaw), z: Math.cos(drift.yaw) };
    const right = { x: Math.cos(drift.yaw), z: -Math.sin(drift.yaw) };
    expect(drift.velocityX * right.x + drift.velocityZ * right.z).not.toBe(0);

    let rough = initial;
    const storm = createOceanConfig(2, 1);
    for (let i = 0; i < 27_000; i++) {
      rough = simulateBoat(
        rough,
        { throttle: i < 900 ? 1 : 0, steering: i % 180 < 60 ? 1 : 0 },
        1 / 30,
        300,
        storm,
        i / 30,
      );
      if (i === 900) expect(rough.linearSpeed).toBeGreaterThan(0);
    }
    expect(
      Object.values(rough).every(
        (value) => typeof value === "boolean" || Number.isFinite(value),
      ),
    ).toBe(true);
    expect(Math.abs(rough.pitch)).toBeLessThanOrEqual((25 * Math.PI) / 180);
    expect(Math.abs(rough.roll)).toBeLessThanOrEqual((30 * Math.PI) / 180);
    expect(forward.x + right.z).toBeCloseTo(0);
  });
});
describe("cannon and projectiles", () => {
  it("separates navigation from validated world aiming", () => {
    const input = validateBoatInput(
      {
        sequence: 2,
        throttle: 1,
        steering: -1,
      },
      1,
    )!;
    expect(input).toEqual({ sequence: 2, throttle: 1, steering: -1 });
    expect(validateBoatInput({ ...input, sequence: 1 }, 1)).toBeNull();
    const aim = validateWeaponAim(
      { inputSequence: 3, aimX: 999, aimY: 0, aimZ: -999 },
      2,
      300,
    )!;
    expect(aim).toMatchObject({ aimX: 150, aimZ: -150 });
    expect(validateWeaponAim({ ...aim, inputSequence: 2 }, 2, 300)).toBeNull();
    const target = calculateWeaponAimTarget(
      { x: 0, y: 0, z: 0, yaw: 0 },
      { inputSequence: 1, aimX: 100, aimY: 0, aimZ: 0 },
    );
    expect(target.yaw).toBeCloseTo(Math.PI / 2);
    const first = stepWeaponAim({ yaw: 0, pitch: 0.3 }, target, 0.05);
    expect(first.yaw).toBeCloseTo(BASIC_CANNON.yawSpeed * 0.05);
    expect(first.yaw).toBeLessThan(target.yaw);
    expect(
      validateTrigger({ weaponSlot: "PRIMARY", clientShotSequence: 4 }),
    ).not.toBeNull();
    expect(
      validateTrigger({ weaponSlot: "SECONDARY", clientShotSequence: 4 }),
    ).toBeNull();
  });
  it("follows a parabola and damages by radius", () => {
    const p = { x: 0, y: 2, z: 0, velocityX: 2, velocityY: 10, velocityZ: 5 },
      next = projectileStep(p, 0.05, 1, 0.01);
    expect(next.y).toBeGreaterThan(p.y);
    expect(next.velocityY).toBeLessThan(p.velocityY);
    expect(splashDamage(2, 10, 30)).toBeCloseTo(24);
    expect(circleHitsBoat(1, 0, { x: 0, z: 0 })).toBe(true);
    const boat = { x: 0, y: 0, z: 0, width: 1.8, length: 4, mastHeight: 4.4 };
    expect(projectileHitsBoat(0.7, 0.5, 0, boat, 0.25)).toBe(true);
    expect(projectileHitsBoat(0, 3, -0.15, boat, 0.25)).toBe(true);
    expect(projectileHitsBoat(0.7, 3, -0.15, boat, 0.25)).toBe(false);
  });
  it("validates settings and ammo", () => {
    expect(
      validateNavalSettings({
        mapSize: 999,
        mapPreset: "wide",
        seaState: "storm",
        windPreset: "gale",
        windDirectionMode: "fixed",
        turbulence: -2,
        islandCoverage: 1,
        maxPlayers: 99,
      }),
    ).toMatchObject({
      mapSize: 600,
      mapPreset: "wide",
      seaState: "storm",
      windPreset: "gale",
      windDirectionMode: "fixed",
      turbulence: 0,
      islandCoverage: 0.15,
      maxPlayers: 8,
    });
    expect(validateAmmo({ ammoId: "EXPLOSIVE" })).toBe("EXPLOSIVE");
    expect(validateAmmo({ ammoId: "NUKE" })).toBeNull();
    expect(validateNavalSettings({}).playgroundRules).toEqual({
      ...DEFAULT_PLAYGROUND_RULES,
      playerDamageEnabled: true,
    });
    expect(
      validateNavalSettings({
        playgroundRules: {
          playerDamageEnabled: true,
          boatCollisionEnabled: false,
          environmentalTargetsEnabled: false,
          automaticRespawnEnabled: false,
        },
      }).playgroundRules,
    ).toEqual({
      playerDamageEnabled: true,
      boatCollisionEnabled: false,
      environmentalTargetsEnabled: false,
      automaticRespawnEnabled: false,
    });
    expect(PROJECTILES.STANDARD.baseDamage).toBeGreaterThan(
      PROJECTILES.EXPLOSIVE.baseDamage,
    );
  });
});
