import {
  MAX_PREDICTION_BUFFER,
  PLAYER_MOVE_SPEED,
  PLAYER_RADIUS,
  WORLD_DEPTH,
  WORLD_WIDTH,
  simulateMovement,
  type PlayerInputMessage,
  type Position2,
} from "@game/protocol";
export class LocalPrediction {
  predicted: Position2 = { x: 0, z: 0 };
  rendered: Position2 = { x: 0, z: 0 };
  private pending: { input: PlayerInputMessage; dt: number }[] = [];
  correctionDistance = 0;
  reset(position: Position2) {
    this.predicted = { ...position };
    this.rendered = { ...position };
    this.pending = [];
  }
  apply(input: PlayerInputMessage, dt: number) {
    this.pending.push({ input, dt });
    if (this.pending.length > MAX_PREDICTION_BUFFER) this.pending.shift();
    this.predicted = this.sim(this.predicted, input, dt);
  }
  reconcile(authoritative: Position2, acknowledged: number) {
    this.pending = this.pending.filter(
      ({ input }) => input.sequence > acknowledged,
    );
    this.predicted = this.pending.reduce(
      (position, sample) => this.sim(position, sample.input, sample.dt),
      { ...authoritative },
    );
    this.correctionDistance = Math.hypot(
      this.predicted.x - this.rendered.x,
      this.predicted.z - this.rendered.z,
    );
    if (this.correctionDistance > 4) this.rendered = { ...this.predicted };
  }
  step(dt: number) {
    const t = 1 - Math.exp(-18 * dt);
    this.rendered.x += (this.predicted.x - this.rendered.x) * t;
    this.rendered.z += (this.predicted.z - this.rendered.z) * t;
  }
  get pendingCount() {
    return this.pending.length;
  }
  private sim(position: Position2, input: PlayerInputMessage, dt: number) {
    return simulateMovement({
      position,
      moveX: input.moveX,
      moveZ: input.moveZ,
      speed: PLAYER_MOVE_SPEED,
      deltaSeconds: dt,
      bounds: { width: WORLD_WIDTH, depth: WORLD_DEPTH, radius: PLAYER_RADIUS },
    });
  }
}
