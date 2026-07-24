import { BOAT_LENGTH, BOAT_WIDTH } from "../constants.js";
import { sampleOceanSurface, type OceanConfig } from "../ocean/waves.js";
import { sampleHullBuoyancy } from "./buoyancy.js";
import {
  BOATS,
  BASIC_CANNON,
  type BoatDefinition,
  type WeaponDefinition,
} from "./definitions.js";
import {
  calculateCrosswindForce,
  calculateRowingForce,
  calculateSailDeployment,
  calculateSailForwardForce,
  calculateSoftSpeedLimit,
  calculateWindRollTorque,
  calculateWindYawTorque,
  type RowingDefinition,
  type SailRuntimeState,
  type SailingDefinition,
  type SailState,
  type WindState,
  type BoatSailingDefinition,
} from "./sailing.js";
import type { WeaponAimInput } from "../messages/clientMessages.js";
export interface BoatSnapshot {
  x: number;
  y: number;
  z: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  yaw: number;
  pitch: number;
  roll: number;
  yawVelocity: number;
  pitchVelocity: number;
  rollVelocity: number;
  linearSpeed: number;
  angularSpeed: number;
  throttle: number;
  steering: number;
  grounded: boolean;
  inShallowWater: boolean;
  sailState?: SailState;
  targetSailState?: SailState;
  sailDeployment?: number;
  rowingForce?: number;
  sailingForce?: number;
  crosswindForce?: number;
}
export interface BoatPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
}
export interface BoatLocalPoint {
  x: number;
  y: number;
  z: number;
}
/** Applies the same YXZ-style boat pose to authoritative and visual muzzle points. */
export function boatLocalToWorld(
  pose: BoatPose,
  local: BoatLocalPoint,
  yaw = pose.yaw,
): BoatLocalPoint {
  const rollCos = Math.cos(pose.roll),
    rollSin = Math.sin(pose.roll),
    pitchCos = Math.cos(pose.pitch),
    pitchSin = Math.sin(pose.pitch),
    yawCos = Math.cos(yaw),
    yawSin = Math.sin(yaw),
    rolledX = local.x * rollCos - local.y * rollSin,
    rolledY = local.x * rollSin + local.y * rollCos,
    pitchedY = rolledY * pitchCos - local.z * pitchSin,
    pitchedZ = rolledY * pitchSin + local.z * pitchCos;
  return {
    x: pose.x + rolledX * yawCos + pitchedZ * yawSin,
    y: pose.y + pitchedY,
    z: pose.z + pitchedZ * yawCos - rolledX * yawSin,
  };
}
export function boatLocalDirection(
  pose: BoatPose,
  local: BoatLocalPoint,
  yaw = pose.yaw,
) {
  const point = boatLocalToWorld({ ...pose, x: 0, y: 0, z: 0 }, local, yaw);
  return { x: point.x, y: point.y, z: point.z };
}
export interface BoatControl {
  throttle: -1 | 0 | 1;
  steering: -1 | 0 | 1;
}
export interface SailingSimulationInput {
  rowing: RowingDefinition;
  sailing: SailingDefinition;
  wind: WindState;
  boat: BoatSailingDefinition;
  runtime: SailRuntimeState;
}
export function simulateBoat(
  state: BoatSnapshot,
  input: BoatControl,
  dtRaw: number,
  mapSize: number,
  ocean: OceanConfig,
  time: number,
  boatDefinition: BoatDefinition = BOATS.BALANCED_SKIF,
  sailingInput?: SailingSimulationInput,
  speedMultiplier = 1,
): BoatSnapshot {
  const dt = Math.min(0.1, Math.max(0, dtRaw));
  const d = boatDefinition;
  const h = d.handling;
  const boost = Math.max(1, speedMultiplier);
  const forward = { x: Math.sin(state.yaw), z: Math.cos(state.yaw) };
  const right = { x: Math.cos(state.yaw), z: -Math.sin(state.yaw) };
  let velocityX = Number.isFinite(state.velocityX)
      ? state.velocityX
      : forward.x * state.linearSpeed,
    velocityY = Number.isFinite(state.velocityY) ? state.velocityY : 0,
    velocityZ = Number.isFinite(state.velocityZ)
      ? state.velocityZ
      : forward.z * state.linearSpeed;
  let forwardVelocity = velocityX * forward.x + velocityZ * forward.z;
  let lateralVelocity = velocityX * right.x + velocityZ * right.z;
  const shallowDrag = state.inShallowWater ? h.shallowWaterDragMultiplier : 1;
  const wave = sampleOceanSurface(state.x, state.z, time, ocean);
  const waveDrift = Math.min(
    h.assist.maximumWaveImpulse,
    h.waveDriftMultiplier * ocean.turbulence,
  );
  const transition = sailingInput
    ? calculateSailDeployment(sailingInput.runtime, dt, sailingInput.sailing)
    : undefined;
  const sailState = transition?.currentState ?? "FURLED";
  const forceSailState =
    transition && transition.currentState !== transition.targetState
      ? transition.targetState
      : sailState;
  const deployment = transition?.deployment ?? 0;
  const rowingForce = sailingInput
    ? calculateRowingForce(
        input.throttle,
        forwardVelocity,
        sailingInput.rowing,
      ) * sailingInput.boat.rowingPowerMultiplier
    : Math.sign(input.throttle) *
      (input.throttle > 0 ? h.forwardAcceleration : h.reverseAcceleration);
  const relativeWind = sailingInput
    ? Math.atan2(
        Math.cos(state.yaw) * sailingInput.wind.directionX -
          Math.sin(state.yaw) * sailingInput.wind.directionZ,
        Math.sin(state.yaw) * sailingInput.wind.directionX +
          Math.cos(state.yaw) * sailingInput.wind.directionZ,
      )
    : 0;
  const sailingForce = sailingInput
    ? calculateSailForwardForce(
        sailingInput.wind,
        relativeWind,
        deployment,
        forceSailState,
        sailingInput.boat,
        sailingInput.sailing,
      )
    : 0;
  const crosswindForce = sailingInput
    ? calculateCrosswindForce(
        sailingInput.wind,
        state.yaw,
        deployment,
        forceSailState,
        sailingInput.boat,
        sailingInput.sailing,
      )
    : 0;
  const speedLimit = sailingInput
    ? calculateSoftSpeedLimit(
        Math.abs(forwardVelocity),
        sailingInput.sailing.physics,
      )
    : 1;
  forwardVelocity +=
    (((rowingForce + sailingForce) * boost) / h.mass) * dt * speedLimit;
  const maximumForwardSpeed = sailingInput
    ? (sailingInput.rowing.maximumForwardSpeed +
        sailingInput.sailing.physics.maximumSailBonusSpeed) *
      boost
    : h.maximumForwardSpeed * boost;
  const maximumReverseSpeed = sailingInput
    ? sailingInput.rowing.maximumReverseSpeed * boost
    : h.maximumReverseSpeed * boost;
  forwardVelocity = Math.min(
    maximumForwardSpeed,
    Math.max(-maximumReverseSpeed, forwardVelocity),
  );
  const waterDrag = h.buoyancy.waterDrag * shallowDrag;
  const sailDrag = sailingInput
    ? sailingInput.sailing.states[forceSailState].dragMultiplier *
      (Math.abs(relativeWind) > Math.PI * 0.65
        ? sailingInput.sailing.physics.headwindDragMultiplier
        : 1)
    : 1;
  forwardVelocity *= Math.exp(-h.forwardDrag * waterDrag * sailDrag * dt);
  lateralVelocity *= Math.exp(-h.lateralDrag * waterDrag * dt);
  const steeringAuthority = Math.min(
    h.maximumSteeringAuthority,
    Math.max(h.minimumSteeringAuthority, h.assist.minimumControlAuthority) +
      (h.maximumSteeringAuthority - h.minimumSteeringAuthority) *
        Math.min(1, Math.abs(forwardVelocity) / h.steeringReferenceSpeed),
  );
  let yawVelocity =
    state.yawVelocity + input.steering * h.minimumSteeringAuthority * 0.5 * dt;
  yawVelocity +=
    input.steering *
    d.turnRate *
    steeringAuthority *
    (sailingInput?.sailing.states[forceSailState].steeringMultiplier ?? 1) *
    Math.sign(forwardVelocity || input.throttle || 1) *
    dt;
  yawVelocity += wave.normalX * h.waveYawMultiplier * ocean.turbulence * dt;
  if (sailingInput)
    yawVelocity +=
      calculateWindYawTorque(
        sailingInput.wind,
        state.yaw,
        deployment,
        sailState,
        sailingInput.boat,
        sailingInput.sailing,
      ) * dt;
  yawVelocity *= Math.exp(-(h.angularDrag + h.assist.steeringRecovery) * dt);
  yawVelocity = Math.max(
    -h.assist.maximumAngularVelocity,
    Math.min(h.assist.maximumAngularVelocity, yawVelocity),
  );
  const yaw = state.yaw + yawVelocity * dt;
  const nextForward = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const nextRight = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  velocityX = nextForward.x * forwardVelocity + nextRight.x * lateralVelocity;
  velocityZ = nextForward.z * forwardVelocity + nextRight.z * lateralVelocity;
  if (sailingInput) {
    const rightX = Math.cos(yaw),
      rightZ = -Math.sin(yaw);
    const windMultiplier = state.grounded
      ? sailingInput.sailing.physics.airborneForceMultiplier
      : state.inShallowWater
        ? sailingInput.sailing.physics.shallowWaterForceMultiplier
        : 1;
    velocityX += rightX * crosswindForce * windMultiplier * dt;
    velocityZ += rightZ * crosswindForce * windMultiplier * dt;
  }
  velocityX += wave.horizontalVelocityX * waveDrift * dt;
  velocityZ += wave.horizontalVelocityZ * waveDrift * dt;

  const hull = sampleHullBuoyancy(
    state.x,
    state.y,
    state.z,
    state.yaw,
    time,
    ocean,
    h.buoyancy.samplePoints,
    h.buoyancy.buoyancySpring,
    h.buoyancy.maximumPitch,
    h.buoyancy.maximumRoll,
  );
  const { buoyancyForce, submergedSamples, pitchTarget, rollTarget } = hull;
  let pitchVelocity =
      state.pitchVelocity +
      (pitchTarget - state.pitch) * h.buoyancy.rotationalSpring * dt -
      state.pitchVelocity * h.buoyancy.rotationalDamping * dt,
    rollVelocity =
      state.rollVelocity +
      (rollTarget - state.roll) * h.buoyancy.rotationalSpring * dt -
      state.rollVelocity * h.buoyancy.rotationalDamping * dt;
  pitchVelocity *= 1 - h.assist.autoStability * dt;
  rollVelocity *= 1 - h.assist.autoStability * dt;
  if (sailingInput)
    rollVelocity +=
      calculateWindRollTorque(
        sailingInput.wind,
        state.yaw,
        deployment,
        forceSailState,
        sailingInput.boat,
        sailingInput.sailing,
      ) *
      (1 - sailingInput.sailing.states[forceSailState].stabilityMultiplier) *
      dt;
  const pitch = Math.max(
      -h.buoyancy.maximumPitch,
      Math.min(h.buoyancy.maximumPitch, state.pitch + pitchVelocity * dt),
    ),
    roll = Math.max(
      -h.buoyancy.maximumRoll,
      Math.min(h.buoyancy.maximumRoll, state.roll + rollVelocity * dt),
    );
  const submergedDrag = submergedSamples
    ? h.buoyancy.submergedDragMultiplier
    : 1;
  velocityY +=
    (buoyancyForce / h.mass -
      9.81 -
      velocityY * h.buoyancy.buoyancyDamping * submergedDrag) *
    dt;
  velocityY = Math.max(-12, Math.min(12, velocityY));
  const half = mapSize / 2 - BOAT_LENGTH / 2;
  const x = Math.min(half, Math.max(-half, state.x + velocityX * dt));
  const z = Math.min(half, Math.max(-half, state.z + velocityZ * dt));
  if (x !== state.x + velocityX * dt) velocityX *= -0.2;
  if (z !== state.z + velocityZ * dt) velocityZ *= -0.2;
  const sailingSnapshot = sailingInput
    ? {
        sailState,
        targetSailState: transition?.targetState ?? sailState,
        sailDeployment: deployment,
        rowingForce,
        sailingForce,
        crosswindForce,
      }
    : {};
  return {
    x,
    y: state.y + velocityY * dt,
    z,
    velocityX,
    velocityY,
    velocityZ,
    yaw,
    pitch,
    roll,
    yawVelocity,
    pitchVelocity,
    rollVelocity,
    linearSpeed: velocityX * nextForward.x + velocityZ * nextForward.z,
    angularSpeed: yawVelocity,
    throttle: input.throttle,
    steering: input.steering,
    grounded: state.grounded,
    inShallowWater: state.inShallowWater,
    ...sailingSnapshot,
  };
}
export function projectileStep(
  p: {
    x: number;
    y: number;
    z: number;
    velocityX: number;
    velocityY: number;
    velocityZ: number;
  },
  dtRaw: number,
  gravityScale: number,
  drag: number,
) {
  const dt = Math.min(0.05, Math.max(0, dtRaw)),
    factor = Math.exp(-drag * dt);
  return {
    x: p.x + p.velocityX * dt,
    y: p.y + p.velocityY * dt,
    z: p.z + p.velocityZ * dt,
    velocityX: p.velocityX * factor,
    velocityY: (p.velocityY - 9.81 * gravityScale * dt) * factor,
    velocityZ: p.velocityZ * factor,
  };
}
export function splashDamage(distance: number, radius: number, damage: number) {
  return radius <= 0 || distance >= radius
    ? 0
    : Math.max(0, damage * (1 - distance / radius));
}
export function circleHitsBoat(
  x: number,
  z: number,
  boat: { x: number; z: number; width?: number; length?: number },
  radius = 0.35,
) {
  return (
    Math.hypot(x - boat.x, z - boat.z) <=
    Math.max(boat.width ?? BOAT_WIDTH, (boat.length ?? BOAT_LENGTH) * 0.35) +
      radius
  );
}

export function projectileHitsBoat(
  x: number,
  y: number,
  z: number,
  boat: {
    x: number;
    y: number;
    z: number;
    yaw?: number;
    rotationY?: number;
    width?: number;
    length?: number;
    mastHeight?: number;
  },
  radius = 0.35,
) {
  const yaw = boat.yaw ?? boat.rotationY ?? 0;
  const dx = x - boat.x;
  const dz = z - boat.z;
  const localX = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  const localZ = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const halfWidth = (boat.width ?? BOAT_WIDTH) / 2;
  const halfLength = (boat.length ?? BOAT_LENGTH) / 2;
  const hullX = Math.max(-halfWidth, Math.min(halfWidth, localX));
  const hullZ = Math.max(-halfLength, Math.min(halfLength, localZ));
  const hitsHull =
    y >= boat.y - 0.75 - radius &&
    y <= boat.y + 1.05 + radius &&
    Math.hypot(localX - hullX, localZ - hullZ) <= radius;
  const hitsMast =
    y >= boat.y + 0.5 - radius &&
    y <= boat.y + 0.5 + (boat.mastHeight ?? 4.4) + radius &&
    Math.hypot(localX, localZ + 0.15) <= 0.1 + radius;
  return hitsHull || hitsMast;
}
export function calculateWeaponAimTarget(
  boat: { x: number; y: number; z: number; yaw: number },
  aim: WeaponAimInput,
  weapon: WeaponDefinition = BASIC_CANNON,
) {
  const dx = aim.aimX - boat.x,
    dy = aim.aimY - (boat.y + 1.25),
    dz = aim.aimZ - boat.z,
    worldYaw = Math.atan2(dx, dz),
    relative = Math.atan2(
      Math.sin(worldYaw - boat.yaw),
      Math.cos(worldYaw - boat.yaw),
    );
  return {
    yaw: Math.max(
      weapon.minimumRelativeYaw,
      Math.min(weapon.maximumRelativeYaw, relative),
    ),
    pitch: Math.max(
      weapon.minimumPitch,
      Math.min(weapon.maximumPitch, Math.atan2(dy, Math.hypot(dx, dz))),
    ),
  };
}
export function stepWeaponAim(
  current: { yaw: number; pitch: number },
  target: { yaw: number; pitch: number },
  dt: number,
  weapon: WeaponDefinition = BASIC_CANNON,
) {
  const move = (value: number, next: number, speed: number) =>
    value + Math.max(-speed * dt, Math.min(speed * dt, next - value));
  return {
    yaw: move(current.yaw, target.yaw, weapon.yawSpeed),
    pitch: move(current.pitch, target.pitch, weapon.pitchSpeed),
  };
}
