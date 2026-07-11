import { shortestAngleLerp, type Position2 } from "@game/protocol";
export class RemoteInterpolation {
  rendered: Position2;
  target: Position2;
  rotation: number;
  targetRotation: number;
  constructor(position: Position2, rotation: number) {
    this.rendered = { ...position };
    this.target = { ...position };
    this.rotation = this.targetRotation = rotation;
  }
  update(target: Position2, rotation: number) {
    this.target = { ...target };
    this.targetRotation = rotation;
  }
  step(dt: number) {
    const distance = Math.hypot(
      this.target.x - this.rendered.x,
      this.target.z - this.rendered.z,
    );
    const t = distance > 12 ? 1 : 1 - Math.exp(-12 * dt);
    this.rendered.x += (this.target.x - this.rendered.x) * t;
    this.rendered.z += (this.target.z - this.rendered.z) * t;
    this.rotation = shortestAngleLerp(this.rotation, this.targetRotation, t);
  }
}
