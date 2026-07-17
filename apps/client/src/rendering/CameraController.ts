import { PerspectiveCamera, Vector3 } from "three";
export class CameraController {
  readonly camera = new PerspectiveCamera(55, 1, 0.1, 1200);
  private target = new Vector3();
  private readonly desired = new Vector3();
  private readonly desiredTarget = new Vector3();
  private distance = 20;
  private kickAmount = 0;
  private shakeAmount = 0;
  private elapsed = 0;
  private reducedMotion = false;
  constructor(private container: HTMLElement) {
    this.resize();
  }
  resize() {
    this.camera.aspect =
      this.container.clientWidth / Math.max(1, this.container.clientHeight);
    this.camera.updateProjectionMatrix();
  }
  follow(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    roll: number,
    linearSpeed: number,
    dt: number,
    aim?: { x: number; y: number; z: number },
    precision = false,
  ) {
    this.elapsed += dt;
    const speedRatio = Math.min(1, Math.abs(linearSpeed) / 15);
    const aimX = aim ? Math.max(-8, Math.min(8, (aim.x - x) * 0.12)) : 0,
      aimZ = aim ? Math.max(-8, Math.min(8, (aim.z - z) * 0.12)) : 0,
      distance = precision ? this.distance * 0.72 : this.distance;
    const shake = this.reducedMotion ? 0 : this.shakeAmount;
    this.desired.set(
      x -
        Math.sin(yaw) * (distance + this.kickAmount) +
        aimX * 0.25 +
        Math.sin(this.elapsed * 71) * shake,
      y +
        10 +
        pitch * 0.16 +
        Math.cos(this.elapsed * 83) * shake * 0.55 +
        Math.sin(this.elapsed * (3.6 + speedRatio * 3.2)) * speedRatio * 0.045,
      z -
        Math.cos(yaw) * (distance + this.kickAmount) +
        aimZ * 0.25 +
        Math.cos(this.elapsed * 67) * shake,
    );
    const t = 1 - Math.exp(-5 * dt);
    this.camera.position.lerp(this.desired, t);
    this.desiredTarget.set(
      x + Math.sin(yaw) * 7 + aimX,
      y + 1,
      z + Math.cos(yaw) * 7 + aimZ,
    );
    this.target.lerp(this.desiredTarget, t);
    this.camera.lookAt(this.target);
    this.camera.rotation.z += roll * 0.035;
    const desiredFov = precision ? 50 + speedRatio * 2 : 55 + speedRatio * 5;
    if (Math.abs(this.camera.fov - desiredFov) > 0.01) {
      this.camera.fov +=
        (desiredFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
    this.kickAmount *= Math.exp(-12 * dt);
    this.shakeAmount *= Math.exp(-9 * dt);
  }
  kick(kick = 1, shake = 0.18) {
    if (this.reducedMotion) return;
    this.kickAmount = Math.max(this.kickAmount, kick);
    this.shakeAmount = Math.max(this.shakeAmount, shake);
  }
  setReducedMotion(value: boolean) {
    this.reducedMotion = value;
    if (value) {
      this.kickAmount = 0;
      this.shakeAmount = 0;
    }
  }
  zoom(delta: number) {
    this.distance = Math.max(
      12,
      Math.min(30, this.distance + Math.sign(delta) * 2),
    );
  }
}
