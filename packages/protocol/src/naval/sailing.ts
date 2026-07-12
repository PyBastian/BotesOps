export type SailState = "FURLED" | "HALF" | "FULL";

export interface WindState {
  directionX: number;
  directionZ: number;
  speed: number;
  gustMultiplier: number;
  simulationTime: number;
}

export function blendWindState(
  from: WindState,
  to: WindState,
  amount: number,
): WindState {
  const t = Math.min(1, Math.max(0, amount));
  const x = from.directionX + (to.directionX - from.directionX) * t;
  const z = from.directionZ + (to.directionZ - from.directionZ) * t;
  const length = Math.hypot(x, z) || 1;
  return {
    directionX: x / length,
    directionZ: z / length,
    speed: from.speed + (to.speed - from.speed) * t,
    gustMultiplier:
      from.gustMultiplier + (to.gustMultiplier - from.gustMultiplier) * t,
    simulationTime: to.simulationTime,
  };
}

export interface WindPresetDefinition {
  baseSpeed: number;
  minimumSpeed: number;
  maximumSpeed: number;
  directionVariationDeg: number;
  directionChangeSpeed: number;
  gustFrequency: number;
  gustStrength: number;
  gustDurationSeconds: number;
}

export interface WindSimulationDefinition {
  enabled: boolean;
  preset: WindPresetDefinition;
  seed: number;
  baseDirectionDeg: number;
  directionMode: "fixed" | "slow_shifting";
}

export interface SailStateDefinition {
  deployment: number;
  windForceMultiplier: number;
  lateralForceMultiplier: number;
  steeringMultiplier: number;
  stabilityMultiplier: number;
  dragMultiplier: number;
}

export interface SailTransitionDefinition {
  furledToHalfSeconds: number;
  halfToFullSeconds: number;
  fullToHalfSeconds: number;
  halfToFurledSeconds: number;
  minimumChangeIntervalSeconds: number;
}

export interface SailEfficiencyDefinition {
  directTailwind: number;
  rearQuarter: number;
  crosswind: number;
  frontQuarter: number;
  directHeadwind: number;
  smoothing: number;
}

export interface SailingPhysicsDefinition {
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
}

export interface SailingDefinition {
  enabled: boolean;
  defaultState: SailState;
  transition: SailTransitionDefinition;
  states: Record<SailState, SailStateDefinition>;
  efficiency: SailEfficiencyDefinition;
  physics: SailingPhysicsDefinition;
}

export interface RowingDefinition {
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

export interface BoatSailingDefinition {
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

export interface SailRuntimeState {
  currentState: SailState;
  targetState: SailState;
  deployment: number;
  transitionStartedAtTick: number;
}

const TAU = Math.PI * 2;
const DEG_TO_RAD = Math.PI / 180;
const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value));
const smoothstep = (value: number) => value * value * (3 - 2 * value);

export function normalizeWind(directionX: number, directionZ: number) {
  const length = Math.hypot(directionX, directionZ);
  return length > 0 && Number.isFinite(length)
    ? { x: directionX / length, z: directionZ / length }
    : { x: 1, z: 0 };
}

export function calculateWindState(
  definition: WindSimulationDefinition,
  simulationTime: number,
): WindState {
  const preset = definition.preset;
  const phase = (definition.seed * 0.00017) % TAU;
  const directionWave =
    definition.directionMode === "fixed"
      ? 0
      : Math.sin(
          simulationTime * definition.preset.directionChangeSpeed + phase,
        ) *
        preset.directionVariationDeg *
        DEG_TO_RAD;
  const direction = definition.baseDirectionDeg * DEG_TO_RAD + directionWave;
  const baseDirection = normalizeWind(Math.sin(direction), Math.cos(direction));
  const speedWave =
    Math.sin(
      simulationTime * Math.max(0.01, preset.directionChangeSpeed * 0.7) +
        phase * 1.7,
    ) *
      0.5 +
    0.5;
  const speed = clamp(
    preset.baseSpeed +
      (preset.maximumSpeed - preset.baseSpeed) * (speedWave - 0.5) * 0.35,
    preset.minimumSpeed,
    preset.maximumSpeed,
  );
  const gustCycle =
    preset.gustFrequency <= 0
      ? 0
      : (simulationTime * preset.gustFrequency + phase / TAU) % 1;
  const gustDuty =
    preset.gustFrequency <= 0
      ? 0
      : clamp(preset.gustDurationSeconds * preset.gustFrequency, 0.05, 1);
  const gustWave =
    gustDuty <= 0 || gustCycle > gustDuty
      ? 0
      : Math.sin((gustCycle / gustDuty) * Math.PI);
  const gustMultiplier =
    1 + clamp(gustWave * preset.gustStrength, 0, preset.gustStrength);
  return {
    directionX: baseDirection.x,
    directionZ: baseDirection.z,
    speed,
    gustMultiplier,
    simulationTime,
  };
}

export function calculateRelativeWindAngle(
  boatYaw: number,
  wind: Pick<WindState, "directionX" | "directionZ">,
) {
  const forwardX = Math.sin(boatYaw);
  const forwardZ = Math.cos(boatYaw);
  const rightX = Math.cos(boatYaw);
  const rightZ = -Math.sin(boatYaw);
  const alignment = forwardX * wind.directionX + forwardZ * wind.directionZ;
  const cross = rightX * wind.directionX + rightZ * wind.directionZ;
  return Math.atan2(cross, alignment);
}

export function calculateSailEfficiency(
  relativeWindAngleRadians: number,
  definition: SailEfficiencyDefinition,
) {
  const angle = Math.abs(
    ((relativeWindAngleRadians + Math.PI) % TAU) - Math.PI,
  );
  const quarter = Math.PI * 0.25;
  const half = Math.PI * 0.5;
  if (angle <= quarter)
    return (
      definition.directTailwind +
      (definition.rearQuarter - definition.directTailwind) *
        smoothstep(angle / quarter)
    );
  if (angle <= half)
    return (
      definition.rearQuarter +
      (definition.crosswind - definition.rearQuarter) *
        smoothstep((angle - quarter) / quarter)
    );
  if (angle <= Math.PI - quarter)
    return (
      definition.crosswind +
      (definition.frontQuarter - definition.crosswind) *
        smoothstep((angle - half) / quarter)
    );
  return clamp(
    definition.frontQuarter +
      (definition.directHeadwind - definition.frontQuarter) *
        smoothstep((angle - (Math.PI - quarter)) / quarter),
    0,
    Math.max(definition.directTailwind, definition.rearQuarter),
  );
}

function transitionDuration(
  from: SailState,
  to: SailState,
  definition: SailTransitionDefinition,
) {
  if (from === "FURLED" && to === "HALF") return definition.furledToHalfSeconds;
  if (from === "HALF" && to === "FULL") return definition.halfToFullSeconds;
  if (from === "FULL" && to === "HALF") return definition.fullToHalfSeconds;
  if (from === "HALF" && to === "FURLED") return definition.halfToFurledSeconds;
  return 0.8;
}

export function calculateSailDeployment(
  runtime: SailRuntimeState,
  deltaSeconds: number,
  definition: SailingDefinition,
): SailRuntimeState {
  if (runtime.currentState === runtime.targetState)
    return {
      ...runtime,
      deployment: definition.states[runtime.currentState].deployment,
    };
  const from = definition.states[runtime.currentState].deployment;
  const to = definition.states[runtime.targetState].deployment;
  const duration = Math.max(
    0.001,
    transitionDuration(
      runtime.currentState,
      runtime.targetState,
      definition.transition,
    ),
  );
  const step = (Math.abs(to - from) / duration) * Math.max(0, deltaSeconds);
  const deployment =
    to > from
      ? Math.min(to, runtime.deployment + step)
      : Math.max(to, runtime.deployment - step);
  return {
    ...runtime,
    deployment,
    currentState:
      deployment === to ? runtime.targetState : runtime.currentState,
  };
}

export function calculateRowingForce(
  throttle: -1 | 0 | 1,
  forwardSpeed: number,
  definition: RowingDefinition,
) {
  if (!definition.enabled || throttle === 0) return 0;
  const reversing = throttle < 0 && forwardSpeed > 0;
  const force = reversing
    ? definition.forwardForce
    : throttle > 0
      ? definition.forwardForce
      : definition.reverseForce;
  const maximum =
    throttle > 0 || reversing
      ? definition.maximumForwardSpeed
      : definition.maximumReverseSpeed;
  const falloff = clamp(
    (Math.abs(forwardSpeed) - definition.forceFalloffStartSpeed) /
      Math.max(0.001, maximum - definition.forceFalloffStartSpeed),
    0,
    1,
  );
  return (
    Math.sign(throttle) *
    force *
    (1 - falloff * (1 - definition.forceAtMaximumSpeed))
  );
}

export function calculateSailForwardForce(
  wind: WindState,
  relativeWindAngle: number,
  deployment: number,
  sailState: SailState,
  boat: BoatSailingDefinition,
  sailing: SailingDefinition,
) {
  if (!sailing.enabled || !boat.supportsSail || deployment <= 0) return 0;
  const state = sailing.states[sailState];
  const efficiency = calculateSailEfficiency(
    relativeWindAngle,
    sailing.efficiency,
  );
  const force =
    wind.speed *
    wind.gustMultiplier *
    deployment *
    state.windForceMultiplier *
    efficiency *
    boat.sailPower *
    boat.sailingSpeedMultiplier *
    sailing.physics.forwardForceMultiplier;
  return clamp(
    force,
    -sailing.physics.maximumSailBonusSpeed,
    sailing.physics.maximumSailBonusSpeed,
  );
}

export function calculateCrosswindForce(
  wind: WindState,
  boatYaw: number,
  deployment: number,
  sailState: SailState,
  boat: BoatSailingDefinition,
  sailing: SailingDefinition,
) {
  if (!sailing.enabled || !boat.supportsSail || deployment <= 0) return 0;
  const rightX = Math.cos(boatYaw);
  const rightZ = -Math.sin(boatYaw);
  const cross = wind.directionX * rightX + wind.directionZ * rightZ;
  const state = sailing.states[sailState];
  return clamp(
    wind.speed *
      wind.gustMultiplier *
      cross *
      deployment *
      state.lateralForceMultiplier *
      boat.sailArea *
      boat.crosswindResistance *
      sailing.physics.lateralForceMultiplier,
    -sailing.physics.maximumSailBonusSpeed,
    sailing.physics.maximumSailBonusSpeed,
  );
}

export function calculateWindYawTorque(
  wind: WindState,
  boatYaw: number,
  deployment: number,
  sailState: SailState,
  boat: BoatSailingDefinition,
  sailing: SailingDefinition,
) {
  const crosswind = calculateCrosswindForce(
    wind,
    boatYaw,
    deployment,
    sailState,
    boat,
    sailing,
  );
  return crosswind * sailing.physics.yawTorqueMultiplier;
}

export function calculateWindRollTorque(
  wind: WindState,
  boatYaw: number,
  deployment: number,
  sailState: SailState,
  boat: BoatSailingDefinition,
  sailing: SailingDefinition,
) {
  const crosswind = calculateCrosswindForce(
    wind,
    boatYaw,
    deployment,
    sailState,
    boat,
    sailing,
  );
  return clamp(
    (crosswind * sailing.physics.rollTorqueMultiplier) /
      Math.max(0.1, boat.windRollResistance),
    -sailing.physics.maximumSailBonusSpeed,
    sailing.physics.maximumSailBonusSpeed,
  );
}

export function calculateSoftSpeedLimit(
  speed: number,
  definition: SailingPhysicsDefinition,
) {
  if (speed <= definition.softSpeedLimitStart) return 1;
  return clamp(
    1 -
      ((speed - definition.softSpeedLimitStart) /
        Math.max(
          0.001,
          definition.absoluteMaximumSpeed - definition.softSpeedLimitStart,
        )) *
        0.75,
    0.15,
    1,
  );
}
