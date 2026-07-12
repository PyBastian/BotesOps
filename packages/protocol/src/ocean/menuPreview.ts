import {
  sampleOceanSurface,
  type OceanConfig,
  type OceanSample,
} from "./waves.js";

export interface MenuOceanPreviewState {
  simulationTime: number;
  oceanSeed: number;
  seaState: string;
  windPreset: string;
  turbulence: number;
  previewPositionX: number;
  previewPositionZ: number;
}

export const damp = (
  current: number,
  target: number,
  response: number,
  dt: number,
) =>
  target +
  (current - target) * Math.exp(-Math.max(0, response) * Math.max(0, dt));

export function dampAngle(
  current: number,
  target: number,
  response: number,
  dt: number,
) {
  const difference = Math.atan2(
    Math.sin(target - current),
    Math.cos(target - current),
  );
  return (
    current +
    difference * (1 - Math.exp(-Math.max(0, response) * Math.max(0, dt)))
  );
}

export function blendOceanConfig(
  from: OceanConfig,
  to: OceanConfig,
  amount: number,
): OceanConfig {
  const t = Math.min(1, Math.max(0, amount));
  return {
    seed: t < 0.5 ? from.seed : to.seed,
    seaLevel: from.seaLevel + (to.seaLevel - from.seaLevel) * t,
    turbulence: from.turbulence + (to.turbulence - from.turbulence) * t,
    components: to.components.map((target, index) => {
      const source = from.components[index] ?? target;
      return {
        directionX:
          source.directionX + (target.directionX - source.directionX) * t,
        directionZ:
          source.directionZ + (target.directionZ - source.directionZ) * t,
        amplitude: source.amplitude + (target.amplitude - source.amplitude) * t,
        wavelength:
          source.wavelength + (target.wavelength - source.wavelength) * t,
        speed: source.speed + (target.speed - source.speed) * t,
        steepness: source.steepness + (target.steepness - source.steepness) * t,
        phase: source.phase + (target.phase - source.phase) * t,
      };
    }),
  };
}

export function sampleOceanConditions(
  x: number,
  z: number,
  simulationTime: number,
  ocean: OceanConfig,
): OceanSample {
  return sampleOceanSurface(x, z, simulationTime, ocean);
}
