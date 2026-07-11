import {
  createOceanConfig,
  simulateBoat,
  type BoatInputMessage,
  type PlayerState,
  type WorldState,
  type BoatSnapshot,
  type SailState,
} from "@game/protocol";
import type { PublicGameConfig } from "@game/config/public";
export class BoatPrediction {
  private boatDefinition?: PublicGameConfig["boats"]["definitions"][string];
  rendered: BoatSnapshot = {
    x: 0,
    y: 0,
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
    sailState: "FURLED",
    targetSailState: "FURLED",
    sailDeployment: 0,
  };
  private pending: { input: BoatInputMessage; dt: number }[] = [];
  constructor(private readonly publicConfig?: PublicGameConfig) {}
  reset(p: PlayerState) {
    this.boatDefinition =
      this.publicConfig?.boats.definitions[p.boatDefinitionId];
    this.rendered = {
      x: p.x,
      y: p.y,
      z: p.z,
      velocityX: p.velocityX,
      velocityY: p.velocityY,
      velocityZ: p.velocityZ,
      yaw: p.rotationY,
      pitch: p.pitch,
      roll: p.roll,
      yawVelocity: p.yawVelocity,
      pitchVelocity: p.pitchVelocity,
      rollVelocity: p.rollVelocity,
      linearSpeed: p.linearSpeed,
      angularSpeed: p.angularSpeed,
      throttle: p.throttle,
      steering: p.steering,
      grounded: p.grounded,
      inShallowWater: p.inShallowWater,
      sailState: p.sailState as SailState,
      targetSailState: p.targetSailState as SailState,
      sailDeployment: p.sailDeployment,
    };
    this.pending = [];
  }
  apply(input: BoatInputMessage, dt: number, state: WorldState) {
    this.pending.push({ input, dt });
    if (this.pending.length > 120) this.pending.shift();
    this.rendered = simulateBoat(
      this.rendered,
      input,
      dt,
      state.mapSize,
      this.createOceanConfig(state),
      state.simulationTime,
      this.boatDefinition,
      this.sailingInput(state),
    );
  }
  reconcile(p: PlayerState, state: WorldState) {
    this.pending = this.pending.filter(
      (s) => s.input.sequence > p.lastProcessedInputSequence,
    );
    const authoritative: BoatSnapshot = {
      x: p.x,
      y: p.y,
      z: p.z,
      velocityX: p.velocityX,
      velocityY: p.velocityY,
      velocityZ: p.velocityZ,
      yaw: p.rotationY,
      pitch: p.pitch,
      roll: p.roll,
      yawVelocity: p.yawVelocity,
      pitchVelocity: p.pitchVelocity,
      rollVelocity: p.rollVelocity,
      linearSpeed: p.linearSpeed,
      angularSpeed: p.angularSpeed,
      throttle: p.throttle,
      steering: p.steering,
      grounded: p.grounded,
      inShallowWater: p.inShallowWater,
      sailState: p.sailState as SailState,
      targetSailState: p.targetSailState as SailState,
      sailDeployment: p.sailDeployment,
    };
    const predicted = this.pending.reduce(
      (v, s) =>
        simulateBoat(
          v,
          s.input,
          s.dt,
          state.mapSize,
          this.createOceanConfig(state),
          state.simulationTime,
          this.boatDefinition,
          this.sailingInput(state, authoritative),
        ),
      authoritative,
    );
    const distance = Math.hypot(
        predicted.x - this.rendered.x,
        predicted.z - this.rendered.z,
      ),
      t = distance > 8 ? 1 : 0.3;
    const numericKeys = [
      "x",
      "y",
      "z",
      "velocityX",
      "velocityY",
      "velocityZ",
      "yaw",
      "pitch",
      "roll",
      "yawVelocity",
      "pitchVelocity",
      "rollVelocity",
      "linearSpeed",
      "angularSpeed",
    ] as const;
    for (const key of numericKeys)
      this.rendered[key] += (predicted[key] - this.rendered[key]) * t;
    this.rendered.throttle = predicted.throttle;
    this.rendered.steering = predicted.steering;
    this.rendered.grounded = predicted.grounded;
    this.rendered.inShallowWater = predicted.inShallowWater;
    this.rendered.sailState = predicted.sailState;
    this.rendered.targetSailState = predicted.targetSailState;
    this.rendered.sailDeployment = predicted.sailDeployment;
  }
  get pendingCount() {
    return this.pending.length;
  }

  private createOceanConfig(state: WorldState) {
    const seaState = this.publicConfig?.ocean.seaStates[state.seaState];
    return createOceanConfig(
      state.oceanSeed || state.mapSeed,
      state.turbulence,
      this.publicConfig?.ocean.physics,
      seaState?.amplitudeMultiplier ?? 1,
      seaState?.speedMultiplier ?? 1,
    );
  }

  private sailingInput(
    state: WorldState,
    snapshot: BoatSnapshot = this.rendered,
  ) {
    if (
      !this.publicConfig?.features.sailing ||
      !this.boatDefinition?.sailing.supportsSail
    )
      return undefined;
    return {
      rowing: this.publicConfig.rowing,
      sailing: this.publicConfig.sailing,
      wind: state.wind,
      boat: this.boatDefinition.sailing,
      runtime: {
        currentState: snapshot.sailState ?? "FURLED",
        targetState: snapshot.targetSailState ?? snapshot.sailState ?? "FURLED",
        deployment: snapshot.sailDeployment ?? 0,
        transitionStartedAtTick: 0,
      },
    };
  }
}
