import { sampleOceanSurface, type OceanConfig } from "../ocean/waves.js";

export interface HullSamplePoint {
  x: number;
  y: number;
  z: number;
  strength: number;
}

export interface HullBuoyancySample {
  averageHeight: number;
  pitchTarget: number;
  rollTarget: number;
  buoyancyForce: number;
  submergedSamples: number;
  foamIntensity: number;
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));

/** Samples a hull using the same points and ocean surface as gameplay. */
export function sampleHullBuoyancy(
  x: number,
  y: number,
  z: number,
  yaw: number,
  time: number,
  ocean: OceanConfig,
  points: ReadonlyArray<HullSamplePoint>,
  buoyancySpring: number,
  maximumPitch: number,
  maximumRoll: number,
): HullBuoyancySample {
  let averageHeight = 0;
  let totalWeight = 0;
  let buoyancyForce = 0;
  let submergedSamples = 0;
  let frontHeight = 0;
  let rearHeight = 0;
  let leftHeight = 0;
  let rightHeight = 0;
  let frontWeight = 0;
  let rearWeight = 0;
  let leftWeight = 0;
  let rightWeight = 0;
  const yawSin = Math.sin(yaw);
  const yawCos = Math.cos(yaw);

  for (const point of points) {
    const sampleX = x + yawSin * point.z + yawCos * point.x;
    const sampleZ = z + yawCos * point.z - yawSin * point.x;
    const sample = sampleOceanSurface(sampleX, sampleZ, time, ocean);
    const weight = Math.max(0, point.strength);
    const depth = sample.height - (y + point.y);
    if (depth > 0) {
      submergedSamples++;
      buoyancyForce += depth * weight * buoyancySpring;
    }
    averageHeight += sample.height * weight;
    totalWeight += weight;
    if (point.z > 0) {
      frontHeight += sample.height * weight;
      frontWeight += weight;
    } else if (point.z < 0) {
      rearHeight += sample.height * weight;
      rearWeight += weight;
    }
    if (point.x > 0) {
      rightHeight += sample.height * weight;
      rightWeight += weight;
    } else if (point.x < 0) {
      leftHeight += sample.height * weight;
      leftWeight += weight;
    }
  }

  const average = (value: number, weight: number) =>
    value / Math.max(1, weight);
  const pitchTarget = clamp(
    (average(rearHeight, rearWeight) - average(frontHeight, frontWeight)) *
      0.42,
    -maximumPitch,
    maximumPitch,
  );
  const rollTarget = clamp(
    (average(rightHeight, rightWeight) - average(leftHeight, leftWeight)) * 0.5,
    -maximumRoll,
    maximumRoll,
  );
  const sampleCount = Math.max(1, points.length);
  return {
    averageHeight: average(averageHeight, totalWeight),
    pitchTarget,
    rollTarget,
    buoyancyForce,
    submergedSamples,
    foamIntensity: clamp(
      submergedSamples / sampleCount +
        Math.abs(pitchTarget) +
        Math.abs(rollTarget),
      0,
      1,
    ),
  };
}
