import type { MenuPreviewConfig } from "@game/config/public";

export const DEFAULT_MENU_PREVIEW_CONFIG: MenuPreviewConfig = {
  enabled: true,
  renderScale: 0.85,
  maximumPixelRatio: 1.5,
  oceanResolution: 72,
  previewWorldSize: 90,
  oceanSeed: 7319,
  boat: {
    anchoredMode: true,
    maximumDriftDistance: 3,
    returnSpring: 0.45,
    verticalResponse: 3.5,
    angularResponse: 2.6,
    maximumPitchDegrees: 24,
    maximumRollDegrees: 32,
  },
  camera: {
    minimumDistance: 5,
    maximumDistance: 12,
    defaultDistance: 7.5,
    targetHeight: 1.1,
    followResponse: 3,
    waveInfluence: 0.12,
  },
  transitions: {
    seaStateBlendSeconds: 1.4,
    windBlendSeconds: 1.2,
    sailBlendSeconds: 0.8,
  },
  effects: { foam: true, spray: true, wake: true, maximumParticles: 32 },
  performance: { hiddenTabFps: 2, reducedMotionFps: 20, normalFps: 60 },
};

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function number(
  value: unknown,
  fallback: number,
  minimum = 0,
  maximum = Number.POSITIVE_INFINITY,
) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
    ? value
    : fallback;
}

function boolean(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

/** Keeps the lobby usable when an older or malformed public config is cached. */
export function parseMenuPreviewConfig(value: unknown): MenuPreviewConfig {
  const source = record(value);
  const boat = record(source.boat);
  const camera = record(source.camera);
  const transitions = record(source.transitions);
  const effects = record(source.effects);
  const performance = record(source.performance);
  const defaults = DEFAULT_MENU_PREVIEW_CONFIG;
  return {
    enabled: boolean(source.enabled, defaults.enabled),
    renderScale: number(source.renderScale, defaults.renderScale, 0.25, 1),
    maximumPixelRatio: number(
      source.maximumPixelRatio,
      defaults.maximumPixelRatio,
      0.5,
      2,
    ),
    oceanResolution: Math.round(
      number(source.oceanResolution, defaults.oceanResolution, 8, 256),
    ),
    previewWorldSize: number(
      source.previewWorldSize,
      defaults.previewWorldSize,
      10,
      1000,
    ),
    oceanSeed: Number.isInteger(source.oceanSeed)
      ? (source.oceanSeed as number)
      : defaults.oceanSeed,
    boat: {
      anchoredMode: boolean(boat.anchoredMode, defaults.boat.anchoredMode),
      maximumDriftDistance: number(
        boat.maximumDriftDistance,
        defaults.boat.maximumDriftDistance,
      ),
      returnSpring: number(boat.returnSpring, defaults.boat.returnSpring),
      verticalResponse: number(
        boat.verticalResponse,
        defaults.boat.verticalResponse,
      ),
      angularResponse: number(
        boat.angularResponse,
        defaults.boat.angularResponse,
      ),
      maximumPitchDegrees: number(
        boat.maximumPitchDegrees,
        defaults.boat.maximumPitchDegrees,
      ),
      maximumRollDegrees: number(
        boat.maximumRollDegrees,
        defaults.boat.maximumRollDegrees,
      ),
    },
    camera: {
      minimumDistance: number(
        camera.minimumDistance,
        defaults.camera.minimumDistance,
        1,
      ),
      maximumDistance: number(
        camera.maximumDistance,
        defaults.camera.maximumDistance,
        1,
      ),
      defaultDistance: number(
        camera.defaultDistance,
        defaults.camera.defaultDistance,
        1,
      ),
      targetHeight: number(camera.targetHeight, defaults.camera.targetHeight),
      followResponse: number(
        camera.followResponse,
        defaults.camera.followResponse,
      ),
      waveInfluence: Math.min(
        1,
        number(camera.waveInfluence, defaults.camera.waveInfluence),
      ),
    },
    transitions: {
      seaStateBlendSeconds: number(
        transitions.seaStateBlendSeconds,
        defaults.transitions.seaStateBlendSeconds,
      ),
      windBlendSeconds: number(
        transitions.windBlendSeconds,
        defaults.transitions.windBlendSeconds,
      ),
      sailBlendSeconds: number(
        transitions.sailBlendSeconds,
        defaults.transitions.sailBlendSeconds,
      ),
    },
    effects: {
      foam: boolean(effects.foam, defaults.effects.foam),
      spray: boolean(effects.spray, defaults.effects.spray),
      wake: boolean(effects.wake, defaults.effects.wake),
      maximumParticles: Math.round(
        number(
          effects.maximumParticles,
          defaults.effects.maximumParticles,
          0,
          256,
        ),
      ),
    },
    performance: {
      hiddenTabFps: number(
        performance.hiddenTabFps,
        defaults.performance.hiddenTabFps,
        1,
      ),
      reducedMotionFps: number(
        performance.reducedMotionFps,
        defaults.performance.reducedMotionFps,
        1,
      ),
      normalFps: number(
        performance.normalFps,
        defaults.performance.normalFps,
        1,
      ),
    },
  };
}
